/** Team work: what the API returns (see `server/src/services/*`). */

export interface DirectoryMember {
  userId: string
  firstName: string | null
  lastName: string | null
  /** "First Last", or `null` when neither is set. */
  name: string | null
  /** Returned only when the name is missing, to tell two unnamed members apart. */
  email?: string | null
  role: 'admin' | 'agent' | 'observer'
  jobTitle: string | null
}

export interface TenantService {
  id: string
  name: string
  description: string | null
  color: string | null
  memberIds: string[]
  /** Categories routed to it. */
  routedCategories: string[]
  /** Open reports attached to it. */
  reportCount: number
}

export interface RoutingRule {
  category: string
  assigneeId: string | null
  serviceId: string | null
}

export type ActivityKind = 'mention' | 'assigned' | 'citizen_reply'

export interface ActivityItem {
  id: string
  kind: ActivityKind
  reportId: string | null
  reportTitle: string | null
  reportReference: string | null
  actorName: string | null
  excerpt: string | null
  readAt: string | null
  createdAt: string
}

export interface TeamEvent {
  id: string
  kind: 'auto_routed' | 'assigned' | 'unassigned' | 'service_changed' | 'planned' | 'unplanned' | 'reopened' | 'merged' | 'merged_into' | 'category_changed' | 'transmitted'
    | 'public_update' | 'public_update_edited' | 'public_update_retracted'
  createdAt: string
  actorName: string | null
  assigneeName: string | null
  serviceName: string | null
  /** `planned`: the date, YYYY-MM-DD. */
  plannedFor?: string | null
  /** `reopened`: the reason; `planned`: the note. */
  note?: string | null
  /**
   * `merged` / `merged_into`: the other reference; `category_changed`: "old → new"; `transmitted`: to whom;
   * `public_update(_edited)`: the published text.
   */
  detail?: string | null
}

/** Where a sending to an external intervener stands. */
export type HandoffState = 'sent' | 'acknowledged' | 'done' | 'expired'

/** A sending as the detail returns it. The link itself is never returned. */
export interface ExternalHandoff {
  id: string
  serviceName: string | null
  recipient: string
  sentAt: string
  expiresAt: string
  acknowledgedAt: string | null
  completedAt: string | null
  state: HandoffState
}

/** What the list says: the latest, and how many. */
export interface ExternalSummary {
  serviceName: string | null
  recipient: string
  sentAt: string
  state: HandoffState
  count: number
}

/** What the team sees of a report beyond the public. */
export interface TeamView {
  assignee: { id: string; name: string | null } | null
  service: { id: string; name: string } | null
  assignedAt: string | null
  events: TeamEvent[]
  /** What residents said: still there, gone, following, thanks. */
  votes?: { toujours_la: number; plus_la: number; suivre: number; merci: number }
  /** Sent outside the town hall, latest first. */
  handoffs?: ExternalHandoff[]
  /** Can the author be blocked, and are they already. `null`: unknown. */
  author?: { blockable: boolean; blocked: boolean } | null
}

export interface BlockedAuthor {
  id: string
  reason: string
  createdAt: string
  blockedBy: string | null
  report: { id: string; reference: string | null; title: string } | null
}

export interface AbuseSettings {
  dailyLimit: number
  blocked: BlockedAuthor[]
}

export interface Counters {
  mine: number
  unassigned: number
  /** The resident answered, nobody has looked yet. */
  replied: number
  /** The question awaits the resident. */
  waiting: number
}

export interface WorkloadAgent {
  userId: string
  name: string | null
  email?: string | null
  role: 'admin' | 'agent'
  services: string[]
  openCount: number
}

export interface InternalMessage {
  id: string
  author_id: string
  author_name: string | null
  content: string
  mentions: string[]
  created_at: string
}

/** List scope: `mine`, `all`, `unassigned`, `external` or `service:<id>`. */
export type Scope = string
