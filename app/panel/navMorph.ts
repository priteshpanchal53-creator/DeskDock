import { animate, cubicBezier, spring } from 'animejs';
import type { NavStyle } from './views/ThemesView';

interface CapturedItem {
  cx: number;
  cy: number;
  svgHtml: string | null;
  active: boolean;
}

export interface NavMorphSnapshot {
  style: NavStyle;
  rect: DOMRect;
  radius: number;
  items: Map<string, CapturedItem>;
}

let activeAnims: ReturnType<typeof animate>[] = [];
let activeArtifacts: HTMLElement[] = [];

const FLUID_OUT = cubicBezier(0.22, 1, 0.36, 1);
const ARC_X = cubicBezier(0.25, 1, 0.5, 1);
const ARC_Y = cubicBezier(0.45, 0, 0.2, 1);

function getNavShell(style: NavStyle): HTMLElement | null {
  if (style === 'dock') return document.querySelector<HTMLElement>('.dd-left-dock');
  if (style === 'sidebar') return document.querySelector<HTMLElement>('.dd-panel-sidebar');
  return (
    document.querySelector<HTMLElement>('.dd-navbar-wrap > div') ??
    document.querySelector<HTMLElement>('.dd-navbar-wrap')
  );
}

function getShellRadius(style: NavStyle): number {
  if (style === 'dock') return 22;
  return 20;
}

export function cancelActiveNavMorph(): void {
  for (const a of activeAnims) {
    try {
      a.pause();
    } catch {
      // ignore
    }
  }
  activeAnims = [];
  for (const el of activeArtifacts) {
    el.remove();
  }
  activeArtifacts = [];
}

/** Capture outgoing nav shell and icon anchors right before React switches `navStyle`. */
export function captureNavMorphSnapshot(style: NavStyle): NavMorphSnapshot | null {
  if (typeof window === 'undefined') return null;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;

  const shell = getNavShell(style);
  if (!shell) return null;
  const rect = shell.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;

  const items = new Map<string, CapturedItem>();
  shell.querySelectorAll<HTMLElement>('[data-nav-morph-item]').forEach((el) => {
    const id = el.dataset.navMorphItem;
    if (!id) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const svg = el.querySelector('svg');
    items.set(id, {
      cx: r.left + r.width * 0.5,
      cy: r.top + r.height * 0.5,
      svgHtml: svg ? svg.outerHTML : null,
      active:
        el.classList.contains('is-active') ||
        el.getAttribute('aria-current') === 'page' ||
        el.getAttribute('aria-selected') === 'true',
    });
  });

  return {
    style,
    rect,
    radius: getShellRadius(style),
    items,
  };
}

/**
 * 120fps physics-based liquid morph powered by `anime.js` v5:
 * - Zero `backdrop-filter` re-rasterization on the moving proxy (pure smooth GPU compositing).
 * - Outgoing bar leaves a soft dissolving silhouette so it melts into the morphing pill.
 * - Morph proxy stretches & cushions from old nav rect -> new nav rect with `spring()`.
 * - Shared icons follow graceful curved arcs (split X/Y bezier curves) matching active vs muted color.
 * - Real incoming shell cross-merges smoothly right as the proxy dissolves.
 */
export function playNavMorph(from: NavMorphSnapshot | null, toStyle: NavStyle): void {
  cancelActiveNavMorph();
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const toShell = getNavShell(toStyle);
  const toRect = toShell?.getBoundingClientRect();
  const toRadius = getShellRadius(toStyle);

  const clearInline = (els: Element[]) => {
    for (const node of els) {
      const el = node as HTMLElement;
      el.style.translate = '';
      el.style.scale = '';
      el.style.opacity = '';
      el.style.transform = '';
      el.style.willChange = '';
    }
  };

  if (!from || !toShell || !toRect || toRect.width < 10 || toRect.height < 10) {
    if (toShell) {
      activeAnims.push(
        animate(toShell, {
          opacity: [0, 1],
          scale: [0.98, 1],
          duration: 320,
          ease: FLUID_OUT,
          onComplete: () => clearInline([toShell]),
        }),
      );
    }
    return;
  }

  // 1. Soft dissolving trail at the outgoing bar so it feels like it pulls away organically.
  const trail = document.createElement('div');
  trail.className = 'dd-nav-morph-trail';
  trail.setAttribute('aria-hidden', 'true');
  trail.style.left = `${from.rect.left}px`;
  trail.style.top = `${from.rect.top}px`;
  trail.style.width = `${from.rect.width}px`;
  trail.style.height = `${from.rect.height}px`;
  trail.style.borderRadius = `${from.radius}px`;
  document.body.appendChild(trail);
  activeArtifacts.push(trail);

  activeAnims.push(
    animate(trail, {
      opacity: [0.55, 0],
      scale: [1, 0.96],
      duration: 240,
      ease: FLUID_OUT,
      onComplete: () => {
        trail.remove();
        activeArtifacts = activeArtifacts.filter((el) => el !== trail);
      },
    }),
  );

  // 2. Main lightweight glass morph pill (no backdrop-filter blur thrash during resize!).
  const proxy = document.createElement('div');
  proxy.className = 'dd-nav-morph-proxy';
  proxy.setAttribute('aria-hidden', 'true');
  proxy.style.left = `${from.rect.left}px`;
  proxy.style.top = `${from.rect.top}px`;
  proxy.style.width = `${from.rect.width}px`;
  proxy.style.height = `${from.rect.height}px`;
  proxy.style.borderRadius = `${from.radius}px`;
  proxy.style.opacity = '0.94';
  document.body.appendChild(proxy);
  activeArtifacts.push(proxy);

  // Hold real incoming shell invisible until the morphing pill arrives & cross-merges.
  const shellTargets: HTMLElement[] = [toShell];
  if (toStyle === 'sidebar') {
    const logoBtn = document.querySelector<HTMLElement>('.dd-logo-origin-btn');
    if (logoBtn) shellTargets.push(logoBtn);
  }
  for (const el of shellTargets) {
    el.style.willChange = 'opacity';
    el.style.opacity = '0';
  }

  const morphSpring = spring({ bounce: 0.1, duration: 560 });

  activeAnims.push(
    animate(proxy, {
      left: [from.rect.left, toRect.left],
      top: [from.rect.top, toRect.top],
      width: [from.rect.width, toRect.width],
      height: [from.rect.height, toRect.height],
      borderRadius: [from.radius, toRadius],
      ease: morphSpring,
    }),
  );

  activeAnims.push(
    animate(proxy, {
      opacity: [0.94, 0.9, 0],
      delay: 280,
      duration: 280,
      ease: FLUID_OUT,
      onComplete: () => {
        proxy.remove();
        activeArtifacts = activeArtifacts.filter((el) => el !== proxy);
      },
    }),
  );

  activeAnims.push(
    animate(shellTargets, {
      opacity: [0, 1],
      delay: 210,
      duration: 340,
      ease: FLUID_OUT,
      onComplete: () => clearInline(shellTargets),
    }),
  );

  // 3. Curved droplet icon flights (split X/Y bezier curves create natural fluid arcs).
  const toItems = Array.from(toShell.querySelectorAll<HTMLElement>('[data-nav-morph-item]'));
  toItems.forEach((el, idx) => {
    const id = el.dataset.navMorphItem;
    const prev = id ? from.items.get(id) : undefined;
    if (!prev || !prev.svgHtml) return;

    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;

    const iconAnchor = el.querySelector('svg') ?? el;
    const tr = iconAnchor.getBoundingClientRect();
    const toCx = tr.left + tr.width * 0.5;
    const toCy = tr.top + tr.height * 0.5;

    // Skip icons scrolled/clipped outside the target shell or scrollable tab track.
    if (toCx < toRect.left + 8 || toCx > toRect.right - 8 || toCy < toRect.top + 8 || toCy > toRect.bottom - 8) {
      return;
    }
    const scrollTrack = el.closest('.dd-sliding-tabs-track, .dd-lgtb-track');
    if (scrollTrack) {
      const trk = scrollTrack.getBoundingClientRect();
      if (toCx < trk.left + 4 || toCx > trk.right - 4) return;
    }

    const ghost = document.createElement('div');
    ghost.className = `dd-nav-morph-icon ${prev.active ? 'is-active' : ''}`;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.left = `${prev.cx - 12}px`;
    ghost.style.top = `${prev.cy - 12}px`;
    ghost.innerHTML = prev.svgHtml;
    document.body.appendChild(ghost);
    activeArtifacts.push(ghost);

    const dx = toCx - prev.cx;
    const dy = toCy - prev.cy;
    const delay = Math.min(idx * 16, 96);

    activeAnims.push(
      animate(ghost, {
        x: { to: dx, ease: ARC_X },
        y: { to: dy, ease: ARC_Y },
        scale: [1, 1.06, 0.94],
        opacity: [0.92, 0.92, 0],
        delay,
        duration: 480,
        ease: FLUID_OUT,
        onComplete: () => {
          ghost.remove();
          activeArtifacts = activeArtifacts.filter((n) => n !== ghost);
        },
      }),
    );
  });

  // 4. Delicate workspace settle (no horizontal fight with `.dd-panel-main`'s CSS margin transition).
  const mainBody = document.querySelector<HTMLElement>('.dd-panel-body');
  if (mainBody) {
    activeAnims.push(
      animate(mainBody, {
        opacity: [0.88, 1],
        duration: 380,
        ease: FLUID_OUT,
        onComplete: () => clearInline([mainBody]),
      }),
    );
  }
}
