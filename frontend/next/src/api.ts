// Everything that crosses the wire: the shapes we read, one fetch, one socket.

export type Status = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
export type Priority = 'no_priority' | 'low' | 'medium' | 'high' | 'urgent';
export type Kind = 'task' | 'bug' | 'feature' | 'chore' | 'docs' | 'tech_debt' | 'refactor' | 'epic';

export interface Principal { id: string; name: string; is_agent: boolean; owner_id?: string | null }
export interface Label { id: string; name: string; color: string }
export interface Issue {
  id: string; project_id: string; identifier: string; number: number; title: string; description: string | null;
  status: Status; priority: Priority; issue_type: Kind; estimate: number | null; assignee_id: string | null;
  creator_id: string | null; creator_name: string | null; creator: Principal | null; sprint_id: string | null; parent_id: string | null;
  completed_at: string | null; created_at: string; updated_at: string; labels: Label[];
}
export interface Comment { id: string; issue_id: string; author_id: string | null; author_name: string | null; content: string; created_at: string }
export interface Activity {
  id: string; issue_id: string | null; user_id: string | null; user_name: string | null; activity_type: string;
  field_name: string | null; old_value: string | null; new_value: string | null; created_at: string;
}
export interface Entry {
  id: string; kind: string; project_id: string | null; issue_id: string | null; issue_identifier: string | null; ritual_name: string | null;
  source_user_id: string | null; source_user_name: string | null; title: string; body: string | null; created_at: string;
  read_at: string | null; state: string; actions: { kind: string; path: string; note: string }[];
}
export interface Project { id: string; name: string; key: string; color: string; issue_count: number }
export interface Sprint { id: string; project_id: string; name: string; status: string; activated_at: string | null; budget: number | null; points_spent: number; limbo: boolean }
export interface Person { user_id: string; name: string; tagline: string | null; mention_handle: string | null; is_agent: boolean; kind: string | null; asleep: boolean }
export interface Relation { id: string; relation_type: string; related_issue_id: string; related_issue_identifier?: string }

const TOKEN = 'chaotic_token'; // the current app's own key, so one sign-in serves both
export const token = () => localStorage.getItem(TOKEN);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN));

export class Refused extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/** The server's refusals come as a string, an object or a list. Always hand back a sentence. */
export function sentence(detail: unknown): string {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? sentence(d)).join('. ');
  if (detail && typeof detail === 'object' && 'message' in detail) return String((detail as { message: unknown }).message);
  return 'The server said no, without saying why.';
}

export async function call<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
      method, keepalive,
      headers: { Authorization: `Bearer ${token()}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Refused("Can't reach the server.", 0);
  }
  if (res.ok) return (res.status === 204 ? null : await res.json()) as T;
  const problem = await res.json().catch(() => null);
  if (res.status === 401 && token()) { setToken(null); location.reload(); }
  throw new Refused(sentence(problem?.detail), res.status, problem?.detail?.error_code);
}
export const get = <T,>(path: string) => call<T>('GET', path);

/** Stay connected to a team's events; `onUp` runs after a gap, so the caller can catch up. */
export function listen(team: string, onEvent: (e: { type: string; entity: string; data: any }) => void, onUp: () => void) {
  let tries = 0, first = true;
  const open = () => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?team_id=${team}`, ['chaotic', `chaotic.bearer.${token()}`]);
    ws.onopen = () => { tries = 0; if (!first) onUp(); first = false; };
    ws.onmessage = (m) => onEvent(JSON.parse(m.data));
    ws.onclose = (e) => { if (e.code !== 4001 && e.code !== 4003) setTimeout(open, Math.min(30000, 500 * 2 ** tries++)); };
  };
  open();
}
