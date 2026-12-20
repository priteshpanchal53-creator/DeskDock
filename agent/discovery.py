"""mDNS local-network discovery advertiser for DeskDock (`_deskdock._tcp.local.`).

Advertises ONLY on private RFC1918 LAN IPv4 addresses (never public IPs).
"""

from __future__ import annotations

import ipaddress
import logging
import socket

from . import __version__

logger = logging.getLogger("deskdock.discovery")

SERVICE_TYPE = "_deskdock._tcp.local."


def detect_all_lan_ipv4s() -> list[str]:
    """Return all active private LAN IPv4 addresses, prioritizing the OS default-route IP."""
    ips: list[str] = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("10.255.255.255", 1))
            ip_str = sock.getsockname()[0]
            addr = ipaddress.ip_address(ip_str)
            if addr.is_private and not addr.is_loopback and not addr.is_link_local:
                ips.append(ip_str)
    except OSError:
        pass

    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, family=socket.AF_INET):
            ip_str = info[4][0]
            try:
                addr = ipaddress.ip_address(ip_str)
            except ValueError:
                continue
            if addr.is_private and not addr.is_loopback and not addr.is_link_local and ip_str not in ips:
                ips.append(ip_str)
    except OSError:
        pass
    return ips


def detect_lan_ipv4() -> str | None:
    """Detect the active private LAN IPv4 address without sending external traffic."""
    ips = detect_all_lan_ipv4s()
    return ips[0] if ips else None


class MdnsAdvertiser:
    """Registers and cleanly unregisters the DeskDock mDNS service."""

    def __init__(self, port: int, pc_name: str | None = None, enabled: bool = True) -> None:
        self.port = port
        self.pc_name = pc_name or socket.gethostname()
        self.enabled = enabled
        self._zeroconf = None
        self._info = None
        self.advertised_ip: str | None = None

    def start(self) -> bool:
        if not self.enabled:
            logger.info("mDNS advertising disabled by configuration.")
            return False

        lan_ip = detect_lan_ipv4()
        if not lan_ip:
            logger.info("No private LAN IPv4 detected; skipping mDNS advertisement.")
            return False

        try:
            from zeroconf import ServiceInfo, Zeroconf

            safe_name = "".join(ch for ch in self.pc_name if ch.isalnum() or ch in ("-", "_")) or "PC"
            service_name = f"DeskDock-{safe_name}.{SERVICE_TYPE}"
            info = ServiceInfo(
                type_=SERVICE_TYPE,
                name=service_name,
                addresses=[socket.inet_aton(lan_ip)],
                port=self.port,
                properties={
                    b"service": b"DeskDock",
                    b"version": __version__.encode("utf-8"),
                    b"pc_name": self.pc_name.encode("utf-8"),
                    b"pairing": b"pin_or_approval",
                },
                server=f"{safe_name}.local.",
            )
            zc = Zeroconf()
            zc.register_service(info)
            self._zeroconf = zc
            self._info = info
            self.advertised_ip = lan_ip
            logger.info("mDNS advertised %s at %s:%d", service_name, lan_ip, self.port)
            return True
        except Exception as exc:
            logger.warning("mDNS advertisement unavailable (%s); continuing without mDNS.", exc)
            return False

    def stop(self) -> None:
        if self._zeroconf is not None and self._info is not None:
            try:
                self._zeroconf.unregister_service(self._info)
                self._zeroconf.close()
                logger.info("mDNS advertisement stopped.")
            except Exception as exc:
                logger.debug("Error stopping mDNS advertiser: %s", exc)
            finally:
                self._zeroconf = None
                self._info = None
                self.advertised_ip = None
