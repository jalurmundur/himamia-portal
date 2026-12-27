export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'inactive';
export type PublishStatus = 'draft' | 'published' | 'archived';
export type WorkProgramProgress =
  | 'draf'
  | 'direncanakan'
  | 'sedang_berjalan'
  | 'selesai'
  | 'ditunda'
  | 'dibatalkan';
export type InternalNoteType =
  | 'draft_proker'
  | 'catatan_rapat'
  | 'pembagian_tugas'
  | 'dokumen_internal'
  | 'draf_laporan';
export type EventType =
  | 'rapat_rutin'
  | 'musma'
  | 'seminar'
  | 'makrab'
  | 'lomba'
  | 'pengabdian_masyarakat'
  | 'lainnya';

export interface DbPeriod {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  is_archived: boolean;
  created_at: string;
}

export interface DbDepartment {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}

export interface DbRole {
  id: string;
  code: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface DbProfile {
  id: string;
  full_name: string;
  nim: string;
  account_status: AccountStatus;
  is_active: boolean;
  avatar_url: string | null;
  requested_department_id: string | null;
  requested_position: string | null;
  requested_period_id: string | null;
  rejection_reason: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMembership {
  id: string;
  user_id: string;
  period_id: string;
  department_id: string | null;
  position_title: string;
  is_public_visible: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department?: Pick<DbDepartment, 'id' | 'name' | 'short_name'> | null;
  period?: Pick<DbPeriod, 'id' | 'name' | 'is_active'> | null;
}

export interface DbUserRole {
  id: string;
  user_id: string;
  role_id: string;
  period_id: string | null;
  department_id: string | null;
  event_id: string | null;
  assigned_by: string | null;
  created_at: string;
  role?: Pick<DbRole, 'id' | 'code' | 'name'> | null;
}

export interface DbAuditLog {
  id: string;
  actor_id: string | null;
  actor_role_snapshot: string | null;
  server_time: string;
  action_type: string;
  module_name: string;
  record_id: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  reason: string | null;
  period_id: string | null;
  event_id: string | null;
}

export interface DbDepartmentPost {
  id: string;
  department_id: string;
  period_id: string;
  title: string;
  slug: string;
  content: string;
  cover_url: string | null;
  status: PublishStatus;
  published_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbInternalNote {
  id: string;
  department_id: string;
  period_id: string;
  note_type: InternalNoteType;
  title: string;
  content: string;
  revision_number: number;
  created_by: string | null;
  updated_by: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbWorkProgram {
  id: string;
  department_id: string;
  period_id: string;
  name: string;
  description: string;
  objective: string;
  person_in_charge: string | null;
  planned_date: string | null;
  executed_date: string | null;
  location: string;
  progress_status: WorkProgramProgress;
  publish_status: PublishStatus;
  result_report: string;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  department?: Pick<DbDepartment, 'id' | 'name' | 'short_name' | 'slug'> | null;
  period?: Pick<DbPeriod, 'id' | 'name'> | null;
  pic?: Pick<DbProfile, 'id' | 'full_name'> | null;
}

export interface DbEvent {
  id: string;
  period_id: string;
  work_program_id: string | null;
  name: string;
  event_type: EventType;
  description: string;
  location_name: string;
  start_at: string;
  end_at: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
  max_accuracy_meters: number;
  attendance_open_at: string | null;
  late_after_at: string | null;
  attendance_close_at: string | null;
  is_public_doc: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  work_program?: Pick<DbWorkProgram, 'id' | 'name'> | null;
  period?: Pick<DbPeriod, 'id' | 'name'> | null;
}

export interface DbEventDivision {
  id: string;
  event_id: string;
  name: string;
  coordinator_id: string | null;
  coordinator?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
}

export interface DbEventMember {
  id: string;
  event_id: string;
  division_id: string;
  user_id: string;
  role_title: string;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
}

export interface DbEventStaff {
  id: string;
  event_id: string;
  user_id: string;
  assigned_at: string;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
}

export interface DbEventParticipant {
  id: string;
  event_id: string;
  user_id: string;
  source_group: string;
  added_at: string;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
}

export interface PublicDepartmentMember {
  period_id: string;
  department_id: string;
  position_title: string;
  full_name: string;
  period_name: string;
}

export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'tidak_hadir';
export type AttendanceMethod =
  | 'self_gps'
  | 'staff_manual'
  | 'leave_approved'
  | 'system_close'
  | 'admin_correction';
export type LeaveRequestType = 'izin' | 'sakit';
export type LeaveRequestStatus = 'menunggu' | 'disetujui' | 'ditolak';

export interface DbAttendance {
  id: string;
  event_id: string;
  user_id: string;
  status: AttendanceStatus;
  is_late: boolean;
  method: AttendanceMethod;
  server_recorded_at: string;
  user_latitude: number | null;
  user_longitude: number | null;
  distance_meters: number | null;
  accuracy_meters: number | null;
  recorded_by: string | null;
  staff_distance_meters: number | null;
  staff_accuracy_meters: number | null;
  is_active_record: boolean;
  correction_reason: string | null;
  corrected_by: string | null;
  corrected_at: string | null;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
  recorder?: Pick<DbProfile, 'id' | 'full_name'> | null;
}

export interface DbLeaveRequest {
  id: string;
  event_id: string;
  user_id: string;
  request_type: LeaveRequestType;
  reason: string;
  evidence_path: string | null;
  status: LeaveRequestStatus;
  submitted_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  event?: Pick<DbEvent, 'id' | 'name' | 'start_at' | 'period_id'> | null;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
  decider?: Pick<DbProfile, 'id' | 'full_name'> | null;
}

export type CashFundType = 'main' | 'event';
export type TransactionType = 'income' | 'expense' | 'transfer_in' | 'transfer_out';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface DbCashFund {
  id: string;
  period_id: string;
  event_id: string | null;
  fund_type: CashFundType;
  name: string;
  is_archived: boolean;
  created_at: string;
  event?: Pick<DbEvent, 'id' | 'name'> | null;
}

export interface DbTransaction {
  id: string;
  cash_fund_id: string;
  period_id: string;
  event_id: string | null;
  transaction_type: TransactionType;
  category: string;
  amount: number;
  transaction_date: string;
  description: string;
  receipt_path: string | null;
  transfer_group_id: string | null;
  archived_at: string | null;
  archive_reason: string | null;
  created_at: string;
  fund?: Pick<DbCashFund, 'id' | 'name' | 'fund_type'> | null;
}

export interface DbBill {
  id: string;
  cash_fund_id: string;
  period_id: string;
  event_id: string | null;
  title: string;
  description: string;
  due_date: string | null;
  archived_at: string | null;
  created_at: string;
  fund?: Pick<DbCashFund, 'id' | 'name' | 'fund_type'> | null;
}

export interface DbBillItem {
  id: string;
  bill_id: string;
  user_id: string;
  amount_due: number;
  amount_paid: number;
  payment_status: PaymentStatus;
  due_date: string | null;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
  bill?: DbBill | null;
}

export interface DbPayment {
  id: string;
  bill_item_id: string;
  transaction_id: string;
  amount: number;
  payment_date: string;
  method: string;
  proof_path: string | null;
  note: string | null;
  created_at: string;
}

export type DocumentType =
  | 'surat_masuk'
  | 'surat_keluar'
  | 'notulensi'
  | 'berita_acara'
  | 'arsip_kegiatan';

export interface DbDocument {
  id: string;
  period_id: string;
  event_id: string | null;
  doc_type: DocumentType;
  document_number: string;
  document_date: string;
  sender: string;
  recipient: string;
  subject: string;
  category: string;
  file_path: string | null;
  file_name: string | null;
  visibility: 'internal' | 'public';
  archived_at: string | null;
  created_at: string;
  event?: Pick<DbEvent, 'id' | 'name'> | null;
}

export type AnnouncementScope = 'all' | 'department' | 'event_committee' | 'user';

export interface DbAnnouncement {
  id: string;
  period_id: string;
  department_id: string | null;
  event_id: string | null;
  target_user_id: string | null;
  target_scope: AnnouncementScope;
  visibility: 'internal' | 'public';
  title: string;
  content: string;
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  created_at: string;
}

export interface DbNotification {
  id: string;
  user_id: string;
  notif_type: string;
  title: string;
  message: string;
  link_path: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface DbAwardCategory {
  id: string;
  period_id: string;
  name: string;
  description: string;
  eval_mode: 'mixed' | 'attendance_assisted';
  vote_weight_pct: number;
  board_weight_pct: number;
  voting_open_at: string | null;
  voting_close_at: string | null;
  allow_all_voters: boolean;
  is_published: boolean;
  created_at: string;
}

export interface DbAwardCandidate {
  id: string;
  category_id: string;
  user_id: string;
  nomination_note: string;
  status: 'nominated' | 'approved' | 'rejected';
  created_at: string;
  profile?: Pick<DbProfile, 'id' | 'full_name' | 'nim'> | null;
}

export interface DbAwardVote {
  id: string;
  category_id: string;
  candidate_id: string;
  voter_id: string;
  voted_at: string;
}

export interface DbAwardScore {
  id: string;
  category_id: string;
  candidate_id: string;
  judge_id: string;
  raw_score: number;
  note: string;
  scored_at: string;
}

export interface DbAwardResult {
  id: string;
  category_id: string;
  candidate_id: string;
  rank_position: 1 | 2 | 3;
  normalized_vote_score: number;
  normalized_board_score: number;
  final_score: number;
  is_approved: boolean;
  is_published: boolean;
  description: string;
  candidate?: DbAwardCandidate | null;
}

export interface PublicAwardWinner {
  id: string;
  period_id: string;
  period_name: string;
  category_name: string;
  recipient_name: string;
  department_name: string | null;
  rank_position: 1 | 2 | 3;
  description: string;
  photo_url: string | null;
}

export interface DbOrganizationAchievement {
  id: string;
  period_id: string;
  department_id: string | null;
  title: string;
  recipient_name: string;
  rank_label: string;
  description: string;
  achieved_date: string | null;
  is_published: boolean;
  created_at: string;
}
