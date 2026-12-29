/**
 * Client-side stale-while-revalidate cache for GitHub Releases metadata.
 * Pairs with Firebase Hosting CDN edge Cache-Control headers so visitors get
 * instant release versions & file sizes without needing a paid backend/Redis server.
 *
 * Strictly exposes ONLY the two supported downloads:
 *   1. DeskDock-Studio-Setup.exe (Windows all-in-one installer)
 *   2. DeskDock.apk              (Android companion app)
 */

export interface ReleaseAssetInfo {
  name: string;
  url: string;
  sizeBytes: number;
  sizeLabel: string;
}

export interface ReleaseInfo {
  version: string;
  publishedAt: string;
  releasesPageUrl: string;
  studioExe: ReleaseAssetInfo;
  androidApk: ReleaseAssetInfo;
  source: 'fallback' | 'cache' | 'live';
  cachedAt: number;
}

const REPO = 'priteshpanchal53-creator/DeskDock';
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;
const STORAGE_KEY = 'deskdock_release_cache_v1';
const TTL_MS = 15 * 60 * 1000; // 15 minutes

export const STUDIO_EXE_FALLBACK_URL = `https://github.com/${REPO}/releases/latest/download/DeskDock-Studio-Setup.exe`;
export const ANDROID_APK_FALLBACK_URL = `https://github.com/${REPO}/releases/latest/download/DeskDock.apk`;
export const GITHUB_REPO_URL = `https://github.com/${REPO}`;

const memoryCache = new Map<string, ReleaseInfo>();

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export const FALLBACK_RELEASE: ReleaseInfo = {
  version: 'v0.3.0',
  publishedAt: '',
  releasesPageUrl: RELEASES_PAGE,
  studioExe: {
    name: 'DeskDock-Studio-Setup.exe',
    url: STUDIO_EXE_FALLBACK_URL,
    sizeBytes: 41434112,
    sizeLabel: '39.5 MB',
  },
  androidApk: {
    name: 'DeskDock.apk',
    url: ANDROID_APK_FALLBACK_URL,
    sizeBytes: 6833271,
    sizeLabel: '6.5 MB',
  },
  source: 'fallback',
  cachedAt: 0,
};

function readLocalCache(): ReleaseInfo | null {
  const mem = memoryCache.get(STORAGE_KEY);
  if (mem) return mem;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReleaseInfo;
    if (!parsed || typeof parsed.cachedAt !== 'number') return null;
    memoryCache.set(STORAGE_KEY, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(info: ReleaseInfo): void {
  memoryCache.set(STORAGE_KEY, info);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
  } catch {
    // Ignore private-mode storage quota errors.
  }
}

export async function getLatestRelease(): Promise<ReleaseInfo> {
  const cached = readLocalCache();
  const isFresh = cached && Date.now() - cached.cachedAt < TTL_MS;
  if (isFresh && cached) {
    return { ...cached, source: 'cache' };
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const res = await fetch(API_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    window.clearTimeout(timer);

    if (!res.ok) {
      return cached ? { ...cached, source: 'cache' } : FALLBACK_RELEASE;
    }

    const data = (await res.json()) as {
      tag_name?: string;
      published_at?: string;
      html_url?: string;
      assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
    };

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const exeAsset = assets.find((a) => a.name?.toLowerCase() === 'deskdock-studio-setup.exe');
    const apkAsset = assets.find((a) => a.name?.toLowerCase() === 'deskdock.apk');

    const info: ReleaseInfo = {
      version: data.tag_name || FALLBACK_RELEASE.version,
      publishedAt: data.published_at || '',
      releasesPageUrl: data.html_url || RELEASES_PAGE,
      studioExe: {
        name: 'DeskDock-Studio-Setup.exe',
        url: exeAsset?.browser_download_url || STUDIO_EXE_FALLBACK_URL,
        sizeBytes: exeAsset?.size || FALLBACK_RELEASE.studioExe.sizeBytes,
        sizeLabel: exeAsset?.size ? formatBytes(exeAsset.size) : FALLBACK_RELEASE.studioExe.sizeLabel,
      },
      androidApk: {
        name: 'DeskDock.apk',
        url: apkAsset?.browser_download_url || ANDROID_APK_FALLBACK_URL,
        sizeBytes: apkAsset?.size || FALLBACK_RELEASE.androidApk.sizeBytes,
        sizeLabel: apkAsset?.size ? formatBytes(apkAsset.size) : FALLBACK_RELEASE.androidApk.sizeLabel,
      },
      source: 'live',
      cachedAt: Date.now(),
    };

    writeLocalCache(info);
    return info;
  } catch {
    return cached ? { ...cached, source: 'cache' } : FALLBACK_RELEASE;
  }
}

export function getInitialReleaseSnapshot(): ReleaseInfo {
  const cached = readLocalCache();
  if (cached) return { ...cached, source: 'cache' };
  return FALLBACK_RELEASE;
}
