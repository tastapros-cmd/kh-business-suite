export interface SyncConfig {
  room: string;
  /** Optional external cloud endpoint (e.g. Firebase Realtime DB https://xxx.firebaseio.com or custom REST JSON URL) */
  cloudUrl: string;
  cloudSecret?: string;
}

export interface SyncStatus {
  mode: 'live-server' | 'cloud' | 'local';
  connected: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  lanIps: string[];
  error?: string;
}

export interface SyncEnvelope<T> {
  updatedAt: number;
  clientId: string;
  payload: T;
}

const CLIENT_ID = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const getClientId = () => CLIENT_ID;

const cleanCloudUrl = (raw: string, room: string, secret?: string) => {
  const base = raw.trim().replace(/\/+$/, '');
  if (!base) return '';
  const safe = room.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  // Firebase Realtime Database style (.firebaseio.com or .firebasedatabase.app)
  if (base.includes('firebaseio.com') || base.includes('firebasedatabase.app')) {
    const auth = secret ? `?auth=${encodeURIComponent(secret)}` : '';
    return `${base}/khbs_rooms/${safe}.json${auth}`;
  }
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}room=${encodeURIComponent(safe)}`;
};

export async function probeLocalServer(room: string): Promise<{ ok: boolean; lanIps: string[]; updatedAt: number }> {
  try {
    const r = await fetch(`/api/info?room=${encodeURIComponent(room)}`, { cache: 'no-store' });
    if (!r.ok) return { ok: false, lanIps: [], updatedAt: 0 };
    const j = await r.json();
    return { ok: !!j.ok, lanIps: Array.isArray(j.lanIps) ? j.lanIps : [], updatedAt: Number(j.updatedAt) || 0 };
  } catch {
    return { ok: false, lanIps: [], updatedAt: 0 };
  }
}

export async function pullRemoteState<T>(cfg: SyncConfig, useServer: boolean): Promise<SyncEnvelope<T> | null> {
  if (cfg.cloudUrl.trim()) {
    const url = cleanCloudUrl(cfg.cloudUrl, cfg.room, cfg.cloudSecret);
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(`Cloud HTTP ${r.status}`);
    const j = await r.json();
    if (!j || !j.payload) return null;
    return j as SyncEnvelope<T>;
  }
  if (useServer) {
    const r = await fetch(`/api/state?room=${encodeURIComponent(cfg.room)}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || !j.payload) return null;
    return j as SyncEnvelope<T>;
  }
  return null;
}

export async function pushRemoteState<T>(cfg: SyncConfig, useServer: boolean, env: SyncEnvelope<T>): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  if (useServer) {
    tasks.push(
      fetch(`/api/state?room=${encodeURIComponent(cfg.room)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(env),
      }),
    );
  }
  if (cfg.cloudUrl.trim()) {
    const url = cleanCloudUrl(cfg.cloudUrl, cfg.room, cfg.cloudSecret);
    tasks.push(
      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(env),
      }).then((r) => {
        if (!r.ok) throw new Error(`Cloud HTTP ${r.status}`);
      }),
    );
  }
  await Promise.all(tasks);
}
