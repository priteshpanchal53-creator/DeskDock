import { useState } from 'react';
import { motion, useScroll, useMotionValueEvent, AnimatePresence } from 'framer-motion';
import { Download, Github, Menu, X } from 'lucide-react';
import { GITHUB_REPO_URL } from '../lib/releaseCache';

const NAV_LINKS = [
  { label: 'Phone', href: '#phone' },
  { label: 'Studio', href: '#studio' },
  { label: 'Setup', href: '#setup' },
];

export function Navbar({ studioExeUrl }: { studioExeUrl: string }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled(latest > 36);
  });

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 pt-4 sm:px-6">
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className={`mx-auto flex max-w-5xl items-center justify-between rounded-full px-4 py-2.5 transition-all duration-300 sm:px-5 ${
          scrolled
            ? 'glass-pill bg-[#0c0e13]/85 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)]'
            : 'border border-white/[0.06] bg-[#0a0c10]/45 backdrop-blur-md'
        }`}
      >
        <a href="#" className="flex items-center gap-2.5 group">
          <img
            src="/logo.png"
            alt="DeskDock"
            className="h-7 w-7 rounded-lg ring-1 ring-white/15 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="text-[15px] font-bold tracking-[-0.02em] text-white">
            DeskDock
          </span>
        </a>

        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[#a3abb8] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="DeskDock on GitHub"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#b4bcc9] transition-colors hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
          >
            <Github className="h-4 w-4" />
          </a>

          <a
            href={studioExeUrl}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#f5f6f8] px-4 py-1.5 text-[13px] font-semibold text-[#08090c] transition-all duration-200 hover:bg-amber-400 active:scale-95"
          >
            <Download className="h-3.5 w-3.5 stroke-[2.4]" />
            Download
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="glass-panel mx-auto mt-2 max-w-sm rounded-2xl p-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#c7cdd8] hover:bg-white/[0.06] hover:text-white"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#download"
                onClick={() => setMenuOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[#0c0d10]"
              >
                <Download className="h-4 w-4" />
                Get Studio .exe &amp; .apk
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
