// API client: JWT auth with automatic refresh, configurable server address, and a built-in demo mode
// that runs the whole app in the browser with sample data (no server needed).
import { demoRequest } from './demo';

declare const __DEMO_BUILD__: boolean;

export type Page<T> = { content: T[]; page: { size: number; number: number; totalElements: number; totalPages: number } };

const LS = {
  server: 'cn.server',
  access: 'cn.access',
  refresh: 'cn.refresh',
  demo: 'cn.demo',
};

function ls(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, v: string | null) {
  try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* storage unavailable */ }
}

/** Desktop & mobile builds keep the server address; the web build talks to the server it was loaded from. */
export function serverUrl(): string {
  const s = ls(LS.server);
  if (s) return s.replace(/\/+$/, '');
  const w = window as unknown as { communitynest?: { serverUrl?: string } };
  if (w.communitynest?.serverUrl) return w.communitynest.serverUrl;
  return '';
}
export function setServerUrl(url: string | null) { lsSet(LS.server, url ? url.trim().replace(/\/+$/, '') : null); }

export function isDemo(): boolean {
  return (typeof __DEMO_BUILD__ !== 'undefined' && __DEMO_BUILD__) || ls(LS.demo) === '1';
}
export function setDemo(on: boolean) { lsSet(LS.demo, on ? '1' : null); }

/** True when this copy has no server to talk to yet (installed mobile app on first launch). */
export function needsServer(): boolean {
  if (isDemo()) return false;
  const proto = window.location.protocol;
  const packaged = proto === 'capacitor:' || proto === 'file:' || proto === 'app:' ||
    (window.location.hostname === 'localhost' && !window.location.port && proto === 'https:');
  return packaged && !serverUrl();
}

export function tokens() { return { access: ls(LS.access), refresh: ls(LS.refresh) }; }
export function setTokens(access: string | null, refresh: string | null) {
  lsSet(LS.access, access);
  lsSet(LS.refresh, refresh);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) { onUnauthorized = fn; }

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  const r = tokens().refresh;
  if (!r) return false;
  refreshing ??= fetch(serverUrl() + '/api/auth/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: r }),
  }).then(async (res) => {
    if (!res.ok) return false;
    const j = await res.json();
    setTokens(j.accessToken, j.refreshToken);
    return true;
  }).catch(() => false).finally(() => { setTimeout(() => (refreshing = null), 0); });
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  if (isDemo()) return demoRequest(method, path, body) as Promise<T>;
  const headers: Record<string, string> = {};
  const t = tokens().access;
  if (t) headers.Authorization = 'Bearer ' + t;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res: Response;
  try {
    res = await fetch(serverUrl() + path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Can\'t reach the server. Check your connection or the server address.');
  }
  if (res.status === 401 && retry && !path.startsWith('/api/auth/login')) {
    if (await tryRefresh()) return request<T>(method, path, body, false);
    setTokens(null, null);
    onUnauthorized();
    throw new ApiError(401, 'Please sign in again');
  }
  if (!res.ok) {
    let msg = res.statusText || 'Request failed';
    try { const j = await res.json(); msg = j.detail || j.message || msg; } catch { /* not JSON */ }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return (await res.blob()) as unknown as T;
}

export const api = {
  get: <T = any>(p: string) => request<T>('GET', p),
  post: <T = any>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  put: <T = any>(p: string, b: unknown) => request<T>('PUT', p, b),
  del: <T = any>(p: string) => request<T>('DELETE', p),
  upload: async (file: File, folder = 'uploads'): Promise<{ key: string; url: string }> => {
    if (isDemo()) return { key: 'demo/' + file.name, url: URL.createObjectURL(file) };
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    return request('POST', '/api/files', fd);
  },
  /** Opens a file or export (adds the auth token, downloads as a file). */
  download: async (path: string, filename: string) => {
    const data = await request<Blob | string>('GET', path);
    const blob = data instanceof Blob ? data : new Blob([String(data)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  /** Fetches an image (e.g. a QR code) with auth and returns an object URL. */
  imageUrl: async (path: string): Promise<string> => {
    const data = await request<Blob | string>('GET', path);
    if (typeof data === 'string') return data; // demo mode returns a data URL
    return URL.createObjectURL(data);
  },
};

export function fileUrl(key?: string | null): string {
  if (!key) return '';
  if (key.startsWith('blob:') || key.startsWith('data:') || key.startsWith('http')) return key;
  return serverUrl() + '/api/files/' + key;
}
