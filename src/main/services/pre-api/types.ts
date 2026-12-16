export interface SearchRecordingsRequest {
  captureSessionId?: string;
  parentRecordingId?: string;
  participantId?: string;
  witnessName?: string;
  defendantName?: string;
  caseReference?: string;
  scheduledFor?: string;
  courtId?: string;
  includeDeleted?: boolean;
  version?: number;
  page?: number;
  size?: number;
}

export interface SearchEditsRequest {
  sourceRecordingId?: string;
  lastModifiedAfter?: string;
  lastModifiedBefore?: string;
  page?: number;
  size?: number;
}

export interface CaptureSession {
  id: string;
  booking_id: string;
  origin: string;
  ingest_address: string;
  live_output_url: string;
  displayed_rtmps_link?: string;
  started_at: string;
  started_by_user_id: string;
  finished_at: string;
  finished_by_user_id: string;
  status: string;
  deleted_at: string;
  court_name: string;
  case_state: string;
  case_closed_at?: string;
  case_reference?: string;
}

export interface Recording {
  id: string;
  parent_recording_id: string;
  version: number;
  filename: string;
  duration: string;
  edit_instructions: string;
  capture_session: CaptureSession;
  deleted_at: string;
  created_at: string;
  case_id: string;
  case_reference: string;
  is_test_case: boolean;
  participants: Participant[];
}

export interface Participant {
  id: string;
  participant_type: string;
  first_name: string;
  last_name: string;
  deleted_at: string;
  created_at: string;
  modified_at: string;
}

export interface RecordingPlaybackData {
  hls_url?: string;
  token?: string;
  src?: string;
  type?: string;
  authorization?: string;
  headers?: { [key: string]: string };
  protectionInfo?: { [key: string]: unknown }[];
}

export interface Pagination {
  currentPage: number;
  totalPages: number;
  totalElements: number;
  size: number;
}

export interface Role {
  id: string;
  name: string;
}

export interface PutUserAccessRequest {
  user_id: string;
  court_id: string;
  role_id: string;
  active: boolean;
  default_court?: boolean;
}

export interface PutAuditRequest {
  id: string;
  category: string;
  activity: string;
  functional_area: string;
  source: string;
  table_name?: string;
  table_record_id?: string;
  audit_details: { [key: string]: string };
}

export interface EditRequest {
  id: string;
  source_recording: Recording;
  edit_instructions: string;
  status: string;
  started_at?: string;
  started_by_user_id?: string;
  finished_at?: string;
  created_at?: string;
  modified_at?: string;
}

export interface PaginatedRequest {
  page?: number;
  size?: number;
}

export interface SearchAuditLogsRequest extends PaginatedRequest {
  after?: string;
  before?: string;
  functionalArea?: string;
  source?: string;
  userName?: string;
  courtId?: string;
  caseReference?: string;
}

export interface Audit {
  id: string;
  category: string;
  activity: string;
  functional_area: string;
  source: string;
  table_name?: string;
  table_record_id?: string;
  created_by?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    phone_number?: string;
    organisation?: string;
  };
  created_at: string;
  audit_details: { [key: string]: string };
}

export interface Court {
  id: string;
  name: string;
  court_type: string;
  location_code: string;
  regions: { name: string }[];
  rooms: { id: string; name: string }[];
}
