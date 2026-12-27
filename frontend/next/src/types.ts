export type Status = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
export type Priority = 'no_priority' | 'urgent' | 'high' | 'medium' | 'low';
export type Kind = 'task' | 'bug' | 'feature' | 'chore' | 'docs' | 'tech_debt' | 'refactor' | 'epic';

export interface Label { id: string; name: string; color: string }
/** A person or an agent, as things name them. */
export interface Principal { id: string; name: string; is_agent: boolean; owner_name?: string | null; kind?: string | null }
export interface Issue {
    id: string; project_id: string; identifier: string; number: number; title: string; description: string | null;
    status: Status; priority: Priority; issue_type: Kind; estimate: number | null; assignee_id: string | null;
    creator_id: string | null; creator_name: string | null; sprint_id: string | null; parent_id: string | null;
    creator?: Principal | null; assignee?: Principal | null; /** Under way though its claim still waits for approval. */ claim_pending_review?: boolean;
    /** What a person last said to the work, while it's news. */ last_decision?: Said | null;
    labels: Label[]; created_at: string; updated_at: string; completed_at: string | null;
}
export interface Person { user_id: string; name: string; mention_handle: string | null; is_agent: boolean; role: 'owner' | 'admin' | 'member' | null; owner_name: string | null; kind?: string | null; avatar_url: string | null }
export interface Project { id: string; key: string; name: string; color: string }
export interface Sprint { id: string; project_id: string; name: string; status: 'planned' | 'active' | 'completed'; budget: number | null; points_spent: number; limbo: boolean; activated_at: string | null; /** Closed here, and not on the server yet. */ closing?: boolean }
export interface Comment { id: string; /** Empty when it's on a document. */ issue_id: string; document_id?: string; author_id: string | null; author_name: string | null; author?: Principal | null; content: string; created_at: string; unsent?: boolean; /** Whom its mentions reached, where we've asked for the whole thread. */ recipients?: { id: string }[] }
export interface Paper {
    id: string; team_id: string; project_id: string | null; title: string; content: string | null; icon: string | null; author_id: string | null; author_name: string | null; author?: Principal | null;
    created_at: string; updated_at: string; labels: Label[];
}
export interface Activity { id: string; user_id: string | null; user_name: string | null; user?: Principal | null; activity_type: string; field_name: string | null; old_value: string | null; new_value: string | null; sprint_name: string | null; created_at: string }
/** A line of somebody's logbook: what they did, and where. */
export interface Did extends Activity { issue_id: string | null; comment_id: string | null; /** Whom that comment's mentions reached. */ recipients: { id: string; name: string }[]; /** Whose move it was, when `user_id` only gave the approval it waited for. */ asked_by_id?: string | null }
/** Newest first. `from`: all they did since then is here; empty when that's all there ever was. */
export interface Logbook { rows: Did[]; from: string }
/** What somebody looks after in a project, in the project's own words. */
export interface Part { project_id: string; user_id: string; rule: string | null; /** False once they've left it. */ here: boolean }
/** People and agents called together by one name. It belongs to the team, and somebody can be in several. */
export interface Crew { id: string; name: string; page_id: string | null; page: { id: string; title: string } | null; people: { user_id: string; user: Principal | null; /** Null when they aren't on the team any more. */ handle: string | null }[] }
export interface Start { issue_id: string; user_id: string | null; at: string }
export interface Finish { issue_id: string; user_id: string; at: string; approver_ids: string[] }
/** What a crew has in progress and what it finished, by who did it. */
export interface Work { started: Start[]; finished: Finish[] }
/** One ticket to another: `from` blocks, repeats or belongs with `to`. */
export interface Tie { id: string; from: string; to: string; type: 'blocks' | 'duplicates' | 'relates_to' }
export interface Relation { id: string; issue_id: string; related_issue_id: string; relation_type: string; related_issue_identifier: string; direction: string }
export interface Entry {
    id: string; /** The comment it's about. */ comment_id?: string | null; kind: string; issue_id: string | null; document_id?: string | null; document_title?: string | null; project_id?: string | null; ritual_id: string | null; ritual_name: string | null; source_user_id: string | null; source_user_name: string | null; source_user?: Principal | null;
    title: string; body: string | null; created_at: string; read_at: string | null; archived_at: string | null; state: string;
}
/** A line on the desk that you have put away, and what it said then. */
export interface Aside { id: string; away: boolean; at: string; /** When it was last about something new, by the server's clock. */ news?: string }
export interface Approval {
    ritual_id: string; ritual_name: string; ritual_prompt: string; trigger: string; approval_mode: 'review' | 'gate';
    /** An older server gives only the name. */ requested_by?: string | null; requester?: Principal | null; requested_by_name: string; requested_at: string | null; attestation_note: string | null; rejected_at: string | null;
}
/** `at` is null for one of your own that the server hasn't got yet. */
export interface Said { verdict: string; ritual_id: string; ritual_name: string; by_id: string | null; by_name: string | null; at: string | null; note: string | null }
/** Work waiting for approval, and what you said to it. */
export interface Decision extends Approval { id: string; issue_id: string; verdict: string | null; note: string | null }
export type Patch = Partial<Pick<Issue, 'title' | 'description' | 'status' | 'priority' | 'issue_type' | 'estimate' | 'assignee_id' | 'sprint_id' | 'parent_id'>> & { label_ids?: string[] };
export interface FileOn { id: string; comment_id: string | null; filename: string; content_type: string; size: number; url: string }
