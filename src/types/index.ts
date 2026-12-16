// Report statuses
/** `transmis`: the e-mail went to the service, nobody has answered yet. */
export type ReportStatus = 'en_attente' | 'transmis' | 'pris_en_charge' | 'resolu' | 'annule' | 'indesirable'

// Main report type, matches the "reports" table
export interface Report {
  id: string
  /** Intervention announced to the resident (YYYY-MM-DD), if any. */
  planned_for?: string | null
  /** A question was asked, the resident has not answered. */
  clarification_requested_at?: string | null
  /** The resident answered and nobody has looked yet. */
  reply_received_at?: string | null
  /** Reference given to the resident (`LAL-2026-00418`): set by the database, never recomputed. */
  reference: string
  title: string
  /** Canonical slug of the national taxonomy (migration 026). */
  category: string
  description: string | null
  photo_url: string | null
  lat: number
  lng: number
  address_approx: string | null
  status: ReportStatus
  user_id: string
  vote_count: number
  ai_assisted: boolean
  /**
   * Where the report comes from (migration 039). `agent` = typed in the back-office: no author to notify.
   * Absent reads as `citizen`.
   */
  source?: 'citizen' | 'agent'
  /** Assignment (migration 048), back-office list only. Absent = nobody. */
  assignee_id?: string | null
  service_id?: string | null
  assigned_at?: string | null
  /** Published reports appear in public lists; cancelled and spam ones are unpublished. */
  is_published?: boolean
  /** Whether the report's own commune has a town hall (detail route only). */
  partner?: boolean
  /** Visible public updates (back-office list only). */
  public_update_count?: number
  /** Sent outside the town hall? Back-office list only, `null` if nowhere. */
  external?: import('./team').ExternalSummary | null
  created_at: string
  updated_at: string
}

// Status history entry, matches the "status_history" table
export interface StatusHistoryEntry {
  id: string
  report_id: string
  old_status: ReportStatus
  new_status: ReportStatus
  agent_id: string | null
  /** Agent name joined by the server; `null` for an external service, the platform or a departed member. */
  agent_name?: string | null
  changed_at: string
  comment: string | null
}
