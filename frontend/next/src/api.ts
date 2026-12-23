// Talking to the server. Nothing else in the app calls fetch.

const TOKEN = 'chaotic_token'; // the current app's sign-in, so there's one
export const token = () => localStorage.getItem(TOKEN);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN));

export class Refused extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function reason(body: any, status: number): string {
  const d = body?.detail ?? body;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((e) => e.msg).join('. ');
  // What a person can act on, not the paragraph written for an agent.
  if (d?.awaiting_approval?.length) return `${d.awaiting_approval.join(' and ')} needs a yes first`;
  if (d?.unattested?.length) return `${d.unattested.join(' and ')} hasn't been done yet`;
  return d?.message ?? `The server said ${status}`;
}

export async function call<T = any>(method: string, path: string, body?: unknown, key?: string): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token()}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (key) headers['Idempotency-Key'] = key;
  let res: Response;
  try {
    res = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), keepalive: method !== 'GET',
    });
  } catch {
    throw new Refused("Can't reach the server", 0);
  }
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Refused(reason(json, res.status), res.status);
  return json;
}
export const get = <T = any>(path: string) => call<T>('GET', path);

/** Live updates. Calls back with each event, and with `up` as the line drops and returns. */
export function listen(teamId: string, onEvent: (e: any) => void, onLine: (up: boolean, again: boolean) => void) {
  let ws: WebSocket, wait = 500, closed = false, before = false;
  const open = () => {
    const at = location.origin.replace(/^http/, 'ws');
    ws = new WebSocket(`${at}/ws?team_id=${teamId}`, ['chaotic', `chaotic.bearer.${token()}`]);
    ws.onopen = () => { wait = 500; onLine(true, before); before = true; };
    ws.onmessage = (m) => onEvent(JSON.parse(m.data));
    ws.onclose = () => { if (closed) return; onLine(false, before); setTimeout(open, wait); wait = Math.min(wait * 2, 15000); };
  };
  open();
  return () => { closed = true; ws.close(); };
}
