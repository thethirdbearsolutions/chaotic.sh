export type Status = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
export type Priority = 'no_priority' | 'urgent' | 'high' | 'medium' | 'low';
export interface Label { id: string; name: string; color: string }
export interface Issue {
  id: string; project_id: string; identifier: string; number: number; title: string; description: string | null;
  status: Status; priority: Priority; issue_type: string; estimate: number | null; assignee_id: string | null;
  sprint_id: string | null; parent_id: string | null; creator_id: string | null; creator_name: string | null;
  labels: Label[]; created_at: string; updated_at: string; completed_at: string | null; claim_pending_review: boolean;
}
export interface Person { user_id: string; name: string; mention_handle: string | null; is_agent: boolean; owner_name: string | null; project_id: string | null }
export interface Project { id: string; name: string; key: string; color: string; team_id: string }
export interface Sprint { id: string; name: string; status: 'planned' | 'active' | 'closed'; budget: number | null; points_spent: number; limbo: boolean }
export interface Action { kind: 'approve' | 'reject' | 'mark_read' | 'archive' | 'reply'; path: string }
export interface Entry {
  id: string; kind: string; issue_id: string | null; issue_identifier: string | null; issue_title: string | null;
  document_title: string | null; ritual_id: string | null; ritual_name: string | null; source_user_id: string | null;
  source_user_name: string | null; title: string; body: string | null; created_at: string; read_at: string | null; actions: Action[];
}
export interface Comment { id: string; issue_id: string; author_id: string | null; author_name: string | null; content: string; created_at: string; waiting?: boolean }
export interface Activity { id: string; user_name: string | null; activity_type: string; field_name: string | null; old_value: string | null; new_value: string | null; sprint_name: string | null; created_at: string }
export interface Relation { id: string; related_issue_id: string; relation_type: string; related_issue_identifier: string; related_issue_title: string; related_issue_status: Status }
export interface Gate { issue_id: string; identifier: string; title: string; status: Status; pending_approvals: { ritual_id: string; ritual_name: string; ritual_prompt: string; approval_mode: string; requested_by_name: string; requested_at: string | null; attestation_note: string | null; rejected_by_name: string | null }[] }
/** What one ticket wants from you, however many entries say so. */
export interface Ask {
  id: string; issue_id: string | null; entries: Entry[]; kind: string; who: string | null; whoId: string | null; verb: string;
  text: string | null; at: string; approve?: string; reject?: string; ritual?: string; needsYou: boolean;
}
