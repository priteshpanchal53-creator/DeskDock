"""Windows Media Session (SMTC), Master Volume, and Audio/Webcam device bridge."""

from __future__ import annotations

import asyncio
import base64
import logging
import subprocess
import threading
import time
from typing import Any

logger = logging.getLogger("deskdock.media")


class MediaBridge:
    """Reads Windows SMTC Now Playing + thumbnail, master volume, and audio/webcam devices.

    WinRT SMTC (`GlobalSystemMediaTransportControlsSessionManager.request_async()`) can
    stall indefinitely on some Windows sessions. It runs strictly on a single background
    daemon thread so it can NEVER block FastAPI's event loop, WebSocket actions, or shortcuts.
    """

    def __init__(self) -> None:
        self._last_thumb_key: str = ""
        self._last_thumb_b64: str | None = None
        self._last_devices_scan: float = 0.0
        self._cached_devices: dict[str, Any] = {"outputs": [], "inputs": [], "webcams": []}
        self._last_vol_scan: float = 0.0
        self._cached_vol: tuple[int, bool] = (50, False)
        self._smtc_lock = threading.Lock()
        self._smtc_cache: dict[str, Any] = {
            "app": "",
            "title": "Nothing playing",
            "artist": "Press Play to resume",
            "playing": False,
            "position_sec": 0,
            "duration_sec": 0,
            "thumbnail": None,
        }
        self._smtc_thread_started = False
        self._smtc_stop = threading.Event()

    def _ensure_smtc_worker(self) -> None:
        with self._smtc_lock:
            if self._smtc_thread_started:
                return
            self._smtc_thread_started = True
        t = threading.Thread(target=self._smtc_worker_loop, name="deskdock-smtc-worker", daemon=True)
        t.start()

    def _smtc_worker_loop(self) -> None:
        try:
            asyncio.run(self._smtc_poll_forever())
        except Exception as exc:
            logger.debug("SMTC worker exited: %s", exc)

    async def _smtc_poll_forever(self) -> None:
        while not self._smtc_stop.is_set():
            try:
                snap = await self._read_smtc_once()
                if snap is not None:
                    with self._smtc_lock:
                        self._smtc_cache = snap
            except Exception as exc:
                logger.debug("SMTC read failed: %s", exc)
            await asyncio.sleep(1.5)

    async def _read_smtc_once(self) -> dict[str, Any] | None:
        from winrt.windows.media.control import (  # type: ignore[import-untyped]
            GlobalSystemMediaTransportControlsSessionManager as SessionManager,
            GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus,
        )
        from winrt.windows.storage.streams import Buffer, InputStreamOptions  # type: ignore[import-untyped]

        mgr = await SessionManager.request_async()
        session = mgr.get_current_session()
        if session is None:
            return {
                "app": "",
                "title": "Nothing playing",
                "artist": "Press Play to resume",
                "playing": False,
                "position_sec": 0,
                "duration_sec": 0,
                "thumbnail": None,
            }

        raw_app = str(session.source_app_user_model_id or "")
        app_name = raw_app.split("!")[0].split(".")[-1].replace("Microsoft", "").strip() or "MEDIA"
        if "msedge" in raw_app.lower():
            app_name = "EDGE"
        elif "chrome" in raw_app.lower():
            app_name = "CHROME"
        elif "spotify" in raw_app.lower():
            app_name = "SPOTIFY"
        else:
            app_name = app_name.upper()[:16]

        pb = session.get_playback_info()
        playing = bool(pb and pb.playback_status == PlaybackStatus.PLAYING)

        tl = session.get_timeline_properties()
        pos_sec = int(max(0, tl.position.total_seconds())) if tl and tl.position else 0
        dur_sec = int(max(0, tl.end_time.total_seconds())) if tl and tl.end_time else 0

        props = await session.try_get_media_properties_async()
        title = str(props.title or "").strip() if props else ""
        artist = str(props.artist or "").strip() if props else ""

        thumb_b64: str | None = None
        thumb_key = f"{app_name}|{title}|{artist}"
        if props and props.thumbnail:
            if thumb_key == self._last_thumb_key and self._last_thumb_b64:
                thumb_b64 = self._last_thumb_b64
            else:
                try:
                    stream = await props.thumbnail.open_read_async()
                    size = int(stream.size)
                    if 0 < size <= 512_000:
                        buf = Buffer(size)
                        await stream.read_async(buf, size, InputStreamOptions.READ_AHEAD)
                        raw_bytes = bytes(buf)
                        if raw_bytes:
                            ctype = str(getattr(stream, "content_type", "") or "image/jpeg")
                            thumb_b64 = f"data:{ctype};base64,{base64.b64encode(raw_bytes).decode('ascii')}"
                            self._last_thumb_key = thumb_key
                            self._last_thumb_b64 = thumb_b64
                except Exception:
                    thumb_b64 = None

        return {
            "app": app_name,
            "title": title or "Nothing playing",
            "artist": artist or ("Playing" if playing else "Paused"),
            "playing": playing,
            "position_sec": pos_sec,
            "duration_sec": dur_sec,
            "thumbnail": thumb_b64,
        }

    def get_master_volume(self, force: bool = False) -> tuple[int, bool]:
        """Return `(volume_pct 0..100, muted)` using pycaw (cached briefly)."""
        now = time.monotonic()
        if not force and now - self._last_vol_scan < 0.8:
            return self._cached_vol
        self._last_vol_scan = now
        try:
            import comtypes  # type: ignore[import-untyped]
            comtypes.CoInitialize()
        except Exception:
            pass
        try:
            from pycaw.pycaw import AudioUtilities  # type: ignore[import-untyped]

            dev = AudioUtilities.GetSpeakers()
            ep = dev.EndpointVolume
            pct = int(round(max(0.0, min(1.0, float(ep.GetMasterVolumeLevelScalar()))) * 100))
            muted = bool(ep.GetMute())
            self._cached_vol = (pct, muted)
            return self._cached_vol
        except Exception:
            return self._cached_vol

    def set_master_volume(self, volume_pct: int) -> tuple[bool, int]:
        """Set Windows master volume `0..100`."""
        clamped = max(0, min(100, int(volume_pct)))
        try:
            from pycaw.pycaw import AudioUtilities  # type: ignore[import-untyped]

            dev = AudioUtilities.GetSpeakers()
            dev.EndpointVolume.SetMasterVolumeLevelScalar(clamped / 100.0, None)
            self._cached_vol = (clamped, self._cached_vol[1])
            self._last_vol_scan = time.monotonic()
            return True, clamped
        except Exception as exc:
            logger.debug("set_master_volume failed: %s", exc)
            return False, clamped

    def set_mic_mute(self, muted: bool) -> bool:
        """Mute or unmute default Windows capture (microphone) endpoint."""
        try:
            from comtypes import CLSCTX_ALL  # type: ignore[import-untyped]
            from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume  # type: ignore[import-untyped]

            mic = AudioUtilities.GetMicrophone()
            if mic is None:
                return False
            iface = mic.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
            vol = iface.QueryInterface(IAudioEndpointVolume)
            vol.SetMute(1 if muted else 0, None)
            return True
        except Exception as exc:
            logger.debug("set_mic_mute failed: %s", exc)
            return False

    def list_devices(self, force: bool = False) -> dict[str, Any]:
        """List active audio output/input devices and webcams (cached for 8s)."""
        now = time.monotonic()
        if not force and now - self._last_devices_scan < 8.0:
            return self._cached_devices
        self._last_devices_scan = now

        outputs: list[dict[str, Any]] = []
        inputs: list[dict[str, Any]] = []
        try:
            import comtypes  # type: ignore[import-untyped]
            comtypes.CoInitialize()
        except Exception:
            pass
        try:
            from pycaw.constants import DEVICE_STATE, EDataFlow  # type: ignore[import-untyped]
            from pycaw.pycaw import AudioUtilities  # type: ignore[import-untyped]

            default_out_id = ""
            default_in_id = ""
            try:
                sp = AudioUtilities.GetSpeakers()
                default_out_id = str(getattr(sp, "id", "") or "")
            except Exception:
                pass
            try:
                mc = AudioUtilities.GetMicrophone()
                default_in_id = str(getattr(mc, "id", "") or "")
            except Exception:
                pass

            all_devs = AudioUtilities.GetAllDevices(
                data_flow=EDataFlow.eAll.value,
                device_state=DEVICE_STATE.ACTIVE.value,
            )
            for d in all_devs:
                did = str(getattr(d, "id", "") or "")
                name = str(getattr(d, "FriendlyName", "") or "Audio Device")
                flow = getattr(d, "data_flow", None)
                is_capture = flow == EDataFlow.eCapture.value or did.startswith("{0.0.1.")
                entry = {
                    "id": did,
                    "name": name,
                    "is_default": did == (default_in_id if is_capture else default_out_id),
                }
                if is_capture:
                    inputs.append(entry)
                else:
                    outputs.append(entry)
        except Exception as exc:
            logger.debug("list_devices audio failed: %s", exc)

        webcams: list[dict[str, Any]] = []
        try:
            import winreg  # type: ignore[import-not-found]

            # Read friendly names of USB/integrated cameras from Windows DeviceClasses registry (fast, no subprocess)
            cam_path = r"SYSTEM\CurrentControlSet\Control\DeviceClasses\{e5323777-f976-4f5b-9b55-b94699c46e44}"
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, cam_path) as key:
                idx = 0
                seen: set[str] = set()
                while True:
                    try:
                        subname = winreg.EnumKey(key, idx)
                        idx += 1
                        with winreg.OpenKey(key, subname) as sk:
                            try:
                                dev_desc, _ = winreg.QueryValueEx(sk, "DeviceDesc")
                                clean = str(dev_desc).split(";")[-1].strip()
                                if clean and clean not in seen:
                                    seen.add(clean)
                                    webcams.append({"id": f"cam_{len(seen)}", "name": clean})
                            except OSError:
                                pass
                    except OSError:
                        break
        except Exception:
            pass

        self._cached_devices = {"outputs": outputs[:8], "inputs": inputs[:8], "webcams": webcams[:4]}
        return self._cached_devices

    def select_audio_device(self, device_id: str) -> bool:
        """Set default Windows audio endpoint via IPolicyConfig COM interface."""
        if not device_id:
            return False
        try:
            import comtypes  # type: ignore[import-untyped]
            from comtypes import CLSCTX_ALL, GUID, HRESULT  # type: ignore[import-untyped]
            from ctypes import POINTER, c_int, c_wchar_p

            class IPolicyConfig(comtypes.IUnknown):
                _iid_ = GUID("{f8679f50-850a-41cf-9c72-430f290290c8}")
                _methods_ = [
                    comtypes.COMMETHOD([], HRESULT, "GetMixFormat", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "GetDeviceFormat", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "ResetDeviceFormat", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "SetDeviceFormat", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "GetProcessingPeriod", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "SetProcessingPeriod", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "GetShareMode", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "SetShareMode", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "GetPropertyValue", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD([], HRESULT, "SetPropertyValue", (["in"], c_wchar_p, "pwstrDeviceId")),
                    comtypes.COMMETHOD(
                        [],
                        HRESULT,
                        "SetDefaultEndpoint",
                        (["in"], c_wchar_p, "pwstrDeviceId"),
                        (["in"], c_int, "role"),
                    ),
                    comtypes.COMMETHOD([], HRESULT, "SetEndpointVisibility", (["in"], c_wchar_p, "pwstrDeviceId"), (["in"], c_int, "bVisible")),
                ]

            comtypes.CoInitialize()
            pc = comtypes.CoCreateInstance(
                GUID("{870af99c-171d-4f9e-af0d-e63df40c2bc9}"),
                IPolicyConfig,
                CLSCTX_ALL,
            )
            for role in (0, 1, 2):  # eConsole, eMultimedia, eCommunications
                pc.SetDefaultEndpoint(device_id, role)
            self._last_devices_scan = 0.0
            return True
        except Exception as exc:
            logger.debug("select_audio_device failed: %s", exc)
            return False

    async def read_media_snapshot(self) -> dict[str, Any]:
        """Return latest cached Windows SMTC snapshot + live master volume without blocking."""
        self._ensure_smtc_worker()
        vol_pct, muted = await asyncio.to_thread(self.get_master_volume)
        with self._smtc_lock:
            snap = dict(self._smtc_cache)
        snap["volume_pct"] = vol_pct
        snap["muted"] = muted
        return snap
