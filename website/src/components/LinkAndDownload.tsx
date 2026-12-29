import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { animate } from 'animejs';
import {
  CheckCircle2,
  Download,
  Github,
  Laptop,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Usb,
  Wifi,
} from 'lucide-react';
import { GITHUB_REPO_URL, type ReleaseInfo } from '../lib/releaseCache';

gsap.registerPlugin(ScrollTrigger);

const SETUP_HEADS = [
  { num: '01', title: 'Install Studio', caption: 'Run the Windows installer.' },
  { num: '02', title: 'Install App', caption: 'Install the APK on Android.' },
  { num: '03', title: 'Allow Link', caption: 'Same Wi-Fi port 8421 or USB.' },
  { num: '04', title: 'Pair Phone', caption: 'Scan QR, enter PIN, or Ask PC.' },
] as const;

export function LinkAndDownload({ release }: { release: ReleaseInfo }) {
  const wrapRef = useRef<HTMLElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const bgWordRef = useRef<HTMLDivElement>(null);
  const [linkMode, setLinkMode] = useState<'wifi' | 'usb'>('wifi');
  const dot1 = useRef<SVGCircleElement>(null);
  const dot2 = useRef<SVGCircleElement>(null);

  // anime.js live signal packets inside Step 04
  useEffect(() => {
    const a: Array<{ pause?: () => void }> = [];
    if (dot1.current) {
      a.push(
        animate(dot1.current, {
          cx: [30, 330],
          opacity: [0, 1, 1, 0],
          duration: linkMode === 'usb' ? 950 : 1500,
          loop: true,
          ease: 'inOutSine',
        })
      );
    }
    if (dot2.current) {
      a.push(
        animate(dot2.current, {
          cx: [330, 30],
          opacity: [0, 1, 1, 0],
          duration: linkMode === 'usb' ? 950 : 1500,
          delay: 500,
          loop: true,
          ease: 'inOutSine',
        })
      );
    }
    return () => a.forEach((x) => x.pause?.());
  }, [linkMode]);

  // Pinned 120fps GPU 3D scroll chapters for all 4 Setup steps
  useEffect(() => {
    const wrap = wrapRef.current;
    const rig = rigRef.current;
    if (!wrap || !rig) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrap,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      tl.fromTo(
        rig,
        { rotateY: -12, rotateX: 9, rotateZ: -1.5, scale: 0.9 },
        { rotateY: 10, rotateX: 3, rotateZ: 1.2, scale: 1.01, ease: 'none', duration: 1 }
      )
        .to(rig, { rotateY: -8, rotateX: 4, rotateZ: -1, scale: 0.98, ease: 'none', duration: 1 })
        .to(rig, { rotateY: 7, rotateX: 2, rotateZ: 0.8, scale: 1.01, ease: 'none', duration: 1 })
        .to(rig, { rotateY: 0, rotateX: 0, rotateZ: 0, scale: 1, ease: 'none', duration: 1 });

      [1, 2, 3].forEach((i) => {
        const at = i - 0.14;
        tl.to(
          `[data-su-card="${i - 1}"]`,
          { opacity: 0, scale: 0.94, y: -22, pointerEvents: 'none', duration: 0.22, ease: 'none' },
          at
        );
        tl.fromTo(
          `[data-su-card="${i}"]`,
          { opacity: 0, scale: 1.04, y: 24, pointerEvents: 'none' },
          { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto', duration: 0.26, ease: 'none' },
          at + 0.08
        );
        tl.to(
          `[data-su-head="${i - 1}"]`,
          { opacity: 0, y: -14, duration: 0.18, ease: 'none' },
          at
        );
        tl.fromTo(
          `[data-su-head="${i}"]`,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.2, ease: 'none' },
          at + 0.08
        );
        tl.to(
          `[data-su-dot="${i - 1}"]`,
          { opacity: 0.32, scale: 0.85, duration: 0.18, ease: 'none' },
          at
        );
        tl.to(
          `[data-su-dot="${i}"]`,
          { opacity: 1, scale: 1.25, duration: 0.18, ease: 'none' },
          at
        );
      });

      if (bgWordRef.current) {
        gsap.to(bgWordRef.current, {
          xPercent: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      {/* Pinned 4-step 3D Scroll Setup & Pairing Guide */}
      <section id="setup" ref={wrapRef} className="relative h-[400vh] bg-transparent">
        <div className="sticky top-0 flex h-[100svh] flex-col items-center justify-center overflow-hidden px-4 sm:px-6 gpu-contain">
          <div aria-hidden="true" className="glow-hero pointer-events-none absolute inset-0" />

          <div
            ref={bgWordRef}
            aria-hidden="true"
            className="gpu-layer pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 whitespace-nowrap select-none font-extrabold tracking-[-0.06em] text-white/[0.024] text-[clamp(7rem,20vw,16rem)]"
          >
            INSTALL &nbsp; ANDROID &nbsp; CONNECT &nbsp; PAIR
          </div>

          {/* GPU cross-faded step headings */}
          <div className="relative z-20 mb-7 h-[88px] w-full max-w-lg text-center">
            {SETUP_HEADS.map((h, i) => (
              <div
                key={h.num}
                data-su-head={i}
                className="gpu-layer absolute inset-x-0 top-0"
                style={{ opacity: i === 0 ? 1 : 0 }}
              >
                <span className="text-[11px] font-bold tracking-[0.22em] text-emerald-400 tabular-nums">
                  SETUP · {h.num} / 04
                </span>
                <h2 className="mt-1.5 text-[clamp(2.2rem,5vw,3.8rem)] font-bold leading-none tracking-[-0.04em] text-white">
                  {h.title}
                </h2>
                <p className="mt-2 text-[14px] text-[#8e96a4]">{h.caption}</p>
              </div>
            ))}
          </div>

          {/* 3D rotating Setup instruction card stage */}
          <div className="relative z-20 w-full max-w-[680px] [perspective:1400px]">
            <div ref={rigRef} className="gpu-layer relative h-[365px] sm:h-[360px]">
              {/* Step 01: Windows Studio .exe */}
              <div
                data-su-card="0"
                className="gpu-layer card-obsidian absolute inset-0 flex flex-col justify-between rounded-[28px] p-6 sm:p-8"
                style={{ opacity: 1, pointerEvents: 'auto' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/30">
                      <Laptop className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="font-mono text-[13px] sm:text-[14px] font-semibold text-amber-300">
                        DeskDock-Studio-Setup.exe
                      </div>
                      <div className="text-[12px] text-[#8e96a4] tabular-nums">
                        {release.studioExe.sizeLabel} · Windows 10 / 11 · {release.version}
                      </div>
                    </div>
                  </div>
                </div>

                <ol className="my-5 space-y-3 text-[13.5px] sm:text-[14.5px] text-[#cbd2de]">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-[11px] font-bold text-amber-300">1</span>
                    <span>Download and run <strong className="text-white">DeskDock-Studio-Setup.exe</strong> (includes PC agent).</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-[11px] font-bold text-amber-300">2</span>
                    <span className="flex items-start gap-1.5">
                      <span>If SmartScreen pops up: <strong className="text-white">More info → Run anyway</strong>.</span>
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-[11px] font-bold text-amber-300">3</span>
                    <span>Open <strong className="text-white">DeskDock Studio</strong> when setup finishes.</span>
                  </li>
                </ol>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={release.studioExe.url}
                    className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-6 py-3 text-[14px] font-bold text-[#08090c] transition-transform duration-150 hover:bg-amber-300 active:scale-95"
                  >
                    <Download className="h-4 w-4 stroke-[2.4]" />
                    Download Studio .exe
                  </a>
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[#8e96a4]">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400/90" />
                    No admin account needed
                  </span>
                </div>
              </div>

              {/* Step 02: Android .apk */}
              <div
                data-su-card="1"
                className="gpu-layer card-obsidian absolute inset-0 flex flex-col justify-between rounded-[28px] p-6 sm:p-8"
                style={{ opacity: 0, pointerEvents: 'none' }}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/30">
                    <Smartphone className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="font-mono text-[13px] sm:text-[14px] font-semibold text-emerald-300">
                      DeskDock.apk
                    </div>
                    <div className="text-[12px] text-[#8e96a4] tabular-nums">
                      {release.androidApk.sizeLabel} · Android 6.0 or later
                    </div>
                  </div>
                </div>

                <ol className="my-5 space-y-3 text-[13.5px] sm:text-[14.5px] text-[#cbd2de]">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-[11px] font-bold text-emerald-300">1</span>
                    <span>Download <strong className="text-white">DeskDock.apk</strong> directly on your Android phone.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-[11px] font-bold text-emerald-300">2</span>
                    <span>Tap the APK and allow <strong className="text-white">Install unknown apps</strong> if prompted.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-[11px] font-bold text-emerald-300">3</span>
                    <span>Open <strong className="text-white">DeskDock</strong> and rotate your phone to landscape.</span>
                  </li>
                </ol>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={release.androidApk.url}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[14px] font-bold text-[#08090c] transition-transform duration-150 hover:bg-emerald-300 active:scale-95"
                  >
                    <Download className="h-4 w-4 stroke-[2.4]" />
                    Download Android .apk
                  </a>
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[#8e96a4]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Keep-awake built in
                  </span>
                </div>
              </div>

              {/* Step 03: Allow Port 8421 (Wi-Fi) or USB */}
              <div
                data-su-card="2"
                className="gpu-layer card-obsidian absolute inset-0 flex flex-col justify-between rounded-[28px] p-6 sm:p-8"
                style={{ opacity: 0, pointerEvents: 'none' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-[14px] font-bold text-white">Choose connection</div>
                  <div className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-0.5">
                    {(
                      [
                        { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
                        { id: 'usb', label: 'USB', icon: Usb },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = linkMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setLinkMode(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                            active ? 'bg-blue-400 text-[#041126]' : 'text-[#8e96a4] hover:text-white'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {linkMode === 'wifi' ? (
                  <ol className="my-4 space-y-3 text-[13.5px] sm:text-[14.5px] text-[#cbd2de]">
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">1</span>
                      <span>Connect both your <strong className="text-white">Windows PC</strong> and <strong className="text-white">Android phone</strong> to the same Wi-Fi network.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">2</span>
                      <span>In DeskDock Studio, open <strong className="text-white">Devices &amp; Settings</strong> (left dock).</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">3</span>
                      <span>Click <strong className="text-white">Allow Port 8421</strong> once so Windows Firewall lets your phone connect.</span>
                    </li>
                  </ol>
                ) : (
                  <ol className="my-4 space-y-3 text-[13.5px] sm:text-[14.5px] text-[#cbd2de]">
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">1</span>
                      <span>Enable <strong className="text-white">USB Debugging</strong> in Android Developer Options.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">2</span>
                      <span>Plug your phone into your PC with a USB data cable and tap <strong className="text-white">Allow</strong>.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-400/15 text-[11px] font-bold text-blue-300">3</span>
                      <span>DeskDock auto-forwards over USB with <strong className="text-white">zero Wi-Fi needed</strong>.</span>
                    </li>
                  </ol>
                )}

                <div className="flex items-center justify-between border-t border-white/[0.07] pt-4 text-[12px] text-[#8e96a4]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Pinned TLS · Local network only
                  </span>
                  <span className="font-mono text-white/70">
                    {linkMode === 'wifi' ? 'Port 8421' : 'adb reverse'}
                  </span>
                </div>
              </div>

              {/* Step 04: Pair with phone (QR / PIN / Ask PC) + live anime.js link */}
              <div
                data-su-card="3"
                className="gpu-layer card-obsidian absolute inset-0 flex flex-col justify-between rounded-[28px] p-6 sm:p-8"
                style={{ opacity: 0, pointerEvents: 'none' }}
              >
                <div className="grid w-full items-center gap-4 grid-cols-[auto_1fr_auto]">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/30">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <svg viewBox="0 0 360 40" className="h-10 w-full" fill="none" aria-hidden="true">
                    <line
                      x1="28"
                      y1="20"
                      x2="332"
                      y2="20"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="2"
                      strokeDasharray={linkMode === 'wifi' ? '6 6' : '0'}
                    />
                    <circle ref={dot1} cx="30" cy="20" r="5" fill="#F59E0B" />
                    <circle ref={dot2} cx="330" cy="20" r="4" fill="#34D399" />
                  </svg>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/30">
                    <Laptop className="h-5 w-5" />
                  </div>
                </div>

                <div className="my-4">
                  <div className="text-[13px] font-semibold text-white mb-2.5">
                    On your phone → tap the <span className="text-amber-300">top-right status pill</span>:
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3">
                      <div className="flex items-center gap-1.5 text-[12px] font-bold text-white">
                        <QrCode className="h-3.5 w-3.5 text-amber-400" />
                        Scan QR
                      </div>
                      <p className="mt-1 text-[11.5px] leading-snug text-[#9aa3b2]">
                        Point at the QR code in Studio → Pair New Phone.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3">
                      <div className="text-[12px] font-bold text-white">6-Digit PIN</div>
                      <p className="mt-1 text-[11.5px] leading-snug text-[#9aa3b2]">
                        Type the one-time code shown in Studio (2-min limit).
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3">
                      <div className="text-[12px] font-bold text-white">Ask PC</div>
                      <p className="mt-1 text-[11.5px] leading-snug text-[#9aa3b2]">
                        Request access and approve right on your PC.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5 text-[12px] text-[#8e96a4]">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    Status turns Connected — you&apos;re live
                  </span>
                  <span>Auto-reconnects every launch</span>
                </div>
              </div>
            </div>
          </div>

          {/* Minimal indicator dots */}
          <div className="relative z-20 mt-8 flex items-center gap-3">
            {SETUP_HEADS.map((h, i) => (
              <span
                key={h.num}
                data-su-dot={i}
                className="gpu-layer h-2 w-2 rounded-full bg-emerald-400"
                style={{ opacity: i === 0 ? 1 : 0.32, transform: i === 0 ? 'scale(1.25)' : 'scale(0.85)' }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Clean 2-file quick download strip */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-[clamp(2rem,4.5vw,3.2rem)] font-extrabold tracking-[-0.045em] text-white">
            Two files. Free forever.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={release.studioExe.url}
              className="inline-flex items-center gap-2.5 rounded-full bg-amber-400 px-7 py-3.5 text-[14px] font-bold text-[#08090c] transition-transform duration-150 hover:bg-amber-300 active:scale-95"
            >
              <Download className="h-4 w-4 stroke-[2.4]" />
              DeskDock-Studio-Setup.exe
            </a>
            <a
              href={release.androidApk.url}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] px-7 py-3.5 text-[14px] font-bold text-white transition-transform duration-150 hover:bg-white/[0.12] active:scale-95"
            >
              <Download className="h-4 w-4 stroke-[2.4] text-emerald-400" />
              DeskDock.apk
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 text-[12px] text-[#6e7685] sm:flex-row">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="DeskDock" className="h-5 w-5 rounded-md" />
            <span className="font-semibold text-white/80">DeskDock</span>
            <span>{release.version}</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="/pair.html" className="hover:text-white transition-colors">Pair</a>
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
