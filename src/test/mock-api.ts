import { vi } from 'vitest';
import {
  Audit,
  Court,
  PaginatedRequest,
  Pagination,
  PutAuditRequest,
  Recording,
  RecordingPlaybackData,
  Role,
  SearchAuditLogsRequest,
  SearchRecordingsRequest,
} from '../main/services/pre-api/types';
import { PreClient } from '../main/services/pre-api/pre-client';
import { AxiosResponse } from 'axios';
import { Terms } from '../main/types/terms';
import { UserBasicAccessInfo } from '../main/types/user-by-court';
import { LiveEvent } from '../main/types/live-event';

export const mockCourts: Court[] = [
  {
    id: '12345678-1234-1234-1234-1234567890ab',
    name: 'Example Court',
    court_type: 'CROWN',
    location_code: 'LOC',
    regions: [
      {
        name: 'Region Name',
      },
    ],
  } as Court,
  {
    id: '12345678-1234-1234-1234-1234567890ac',
    name: 'Example Court 2',
    court_type: 'CROWN',
    location_code: 'LOC2',
    regions: [
      {
        name: 'Region Name 2',
      },
    ],
  } as Court,
];

export const mockLiveEvents: LiveEvent[] = [
  {
    id: '12345678-1234-1234-1234-1234567890ab',
    name: 'Example Live Event',
    description: 'Example Live Event Description',
    resource_state: 'RUNNING',
  } as LiveEvent,
];

export const mockAuditLogs: Audit[] = [
  {
    id: '12345678-1234-1234-1234-1234567890ab',
    functional_area: 'Video Player',
    category: 'Recording',
    activity: 'Play',
    source: 'PORTAL',
    audit_details: {
      recordingId: '12245678-1234-1234-1234-1234567890ab',
    },
    created_by: {
      id: '12345678-1234-1234-1234-1234567890ab',
      first_name: 'Example',
      last_name: 'Example',
      email: 'example@example.com',
    },
    created_at: '2021-09-01T12:00:00Z',
  } as Audit,
  {
    id: '12345678-1234-1234-1234-1234567890ac',
    functional_area: 'Video Player',
    category: 'Recording',
    activity: 'Play',
    source: 'PORTAL',
    audit_details: {
      recordingId: '12345678-1234-1234-1234-1234567890ac',
    },
    created_by: {
      id: '12345678-1234-1234-1234-1234567890ab',
      first_name: 'Example',
      last_name: 'Example',
      email: 'example@example.com',
    },
    created_at: '2021-09-01T12:00:00Z',
  } as Audit,
];

export const mockRecordings: Recording[] = [
  {
    id: '12345678-1234-1234-1234-1234567890ab',
    parent_recording_id: 'parentId',
    version: 1,
    filename: 'filename',
    duration: 'duration',
    edit_instructions: 'editInstructions',
    case_id: '12345678-1234-1234-1234-1234567890ab',
    capture_session: {
      id: '',
      booking_id: '',
      origin: '',
      ingest_address: '',
      live_output_url: '',
      started_at: '',
      started_by_user_id: '',
      finished_at: '',
      finished_by_user_id: '',
      status: '',
      deleted_at: '',
      court_name: '',
      case_state: 'PENDING_CLOSURE',
    },
    deleted_at: 'deletedAt',
    created_at: 'createdAt',
    case_reference: 'caseReference',
    is_test_case: false,
    participants: [],
  } as Recording,
  {
    id: '12345678-1234-1234-1234-1234567890ac',
    parent_recording_id: 'parentId',
    version: 1,
    filename: 'filename',
    duration: 'duration',
    edit_instructions: 'editInstructions',
    case_id: '12345678-1234-1234-1234-1234567890ac',
    capture_session: {
      id: '',
      booking_id: '',
      origin: '',
      ingest_address: '',
      live_output_url: '',
      started_at: '',
      started_by_user_id: '',
      finished_at: '',
      finished_by_user_id: '',
      status: '',
      deleted_at: '',
      court_name: '',
      case_state: 'OPEN',
    },
    deleted_at: 'deletedAt',
    created_at: 'createdAt',
    case_reference: 'caseReference',
    is_test_case: false,
    participants: [],
  } as Recording,
];

export const mockPagination = {
  currentPage: 0,
  totalPages: 1,
  totalElements: 2,
  size: 10,
} as Pagination;

// needs to return the paginated list
export const mockedPaginatedRecordings = {
  _embedded: {
    recordingDTOList: mockRecordings,
  },
  page: {
    size: 20,
    totalElements: 2,
    totalPages: 1,
    number: 0,
  },
};

export const mockedPaginatedAuditLogs = {
  _embedded: {
    auditDTOList: mockAuditLogs,
  },
  page: {
    size: 20,
    totalElements: 2,
    totalPages: 1,
    number: 0,
  },
};

export const mockedPaginatedCourts = {
  _embedded: {
    courtDTOList: mockCourts,
  },
  page: {
    size: 20,
    totalElements: 2,
    totalPages: 1,
    number: 0,
  },
};

export const mockedCaptureSessions = [
  {
    id: 'f39e43c0-5df9-4510-b9f9-fda8da2d623e',
    booking_id: 'booking-1',
    origin: 'PRE',
    ingest_address:
      'rtmps://in-21ec6331-6071-4dc0-a559-6c6525bc2b8f.uksouth-4.streaming.mediakind.com:2935/4797de84-c666-4d06-92f9-f64cf1e31151',
    live_output_url:
      'https://ep-default-live-pre-mkio-stg.uksouth-4.streaming.mediakind.com/f39e43c05df94510b9f9fda8da2d623e/index.qfm/manifest(format=m3u8-cmaf)',
    started_at: '2026-12-11T07:15:34.117Z',
    started_by_user_id: '63206718-60ef-4ae4-bec8-d06deb0152e5',
    finished_at: '2026-12-11T07:15:47.594Z',
    finished_by_user_id: '63206718-60ef-4ae4-bec8-d06deb0152e5',
    status: 'RECORDING_AVAILABLE',
    court_name: '102 Petty France',
    case_state: 'OPEN',
    displayed_rtmps_link:
      'rtmps://in-21ec6331-6071-4dc0-a559-6c6525bc2b8f.uksouth-4.streaming.mediakind.com:2935/4797de84-c666-4d06-92f9-f64cf1e31151/102-PR-2722944360',
  },
  {
    id: 'abc123c0-5df9-4510-b9f9-fda8da2d623e',
    booking_id: 'booking-2',
    origin: 'PRE',
    ingest_address:
      'rtmps://in-21ec6331-6071-4dc0-a559-6c6525bc2b8f.uksouth-4.streaming.mediakind.com:2935/4797de84-c666-4d06-92f9-f64cf1e31151',
    live_output_url:
      'https://ep-default-live-pre-mkio-stg.uksouth-4.streaming.mediakind.com/f39e43c05df94510b9f9fda8da2d623e/index.qfm/manifest(format=m3u8-cmaf)',
    started_at: '2026-12-11T07:15:34.117Z',
    started_by_user_id: '63206718-60ef-4ae4-bec8-d06deb0152e5',
    finished_at: '2026-12-11T07:15:47.594Z',
    finished_by_user_id: '63206718-60ef-4ae4-bec8-d06deb0152e5',
    status: 'PROCESSING',
    court_name: 'Test Court',
    case_state: 'OPEN',
    displayed_rtmps_link:
      'rtmps://in-21ec6331-6071-4dc0-a559-6c6525bc2b8f.uksouth-4.streaming.mediakind.com:2935/4797de84-c666-4d06-92f9-f64cf1e31151/102-PR-2722944360',
  },
];

export const mockedBookings = [
  {
    booking_id: 'booking-1',
    case_reference: '102-PR-1',
  },
  {
    booking_id: 'booking-2',
    case_reference: 'TEST-2',
  },
];

export const mockXUserId = 'a114f40e-bdba-432d-b53f-37169ee5bf99';

export function mock() {
  mockGetRecording();
  mockGetRecordings();
  mockGetRecordingPlaybackData();
}

export function mockGetBookings(bookings?: { booking_id: string; case_reference: string }[]) {
  if (bookings !== undefined) {
    vi.spyOn(PreClient.prototype, 'fetchBookingCaseReferenceForDate').mockImplementation(
      async (xUserId: string, date: string) => {
        const bookingInfo = new Map<string, string>();
        bookings.forEach(booking => {
          bookingInfo.set(booking.booking_id, booking.case_reference);
        });
        return Promise.resolve(bookingInfo);
      }
    );
    return;
  }
}

export function mockGetCaptureSessions(captureSessions?: any[]) {
  if (captureSessions !== undefined) {
    vi.spyOn(PreClient.prototype, 'fetchCaptureSessionsForToday').mockImplementation(async (xUserId: string) => {
      return Promise.resolve(captureSessions);
    });
    return;
  }
}

export function mockGetRecording(recording?: Recording | null) {
  if (recording !== undefined) {
    vi.spyOn(PreClient.prototype, 'getRecording').mockImplementation(async (xUserId: string, id: string) => {
      return Promise.resolve(recording);
    });
    return;
  }

  vi.spyOn(PreClient.prototype, 'getRecording').mockImplementation(async (xUserId: string, id: string) => {
    return Promise.resolve(mockRecordings.find(r => r.id === id) || null);
  });
}

export function mockGetRecordings(recordings?: Recording[], page: number = 0) {
  if (recordings !== undefined) {
    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(recordings.length / 10),
      totalElements: recordings.length,
      size: 10,
    } as Pagination;
    const recordingSubset = recordings.slice(page * 10, (page + 1) * 10);

    vi.spyOn(PreClient.prototype, 'getRecordings').mockImplementation(
      async (xUserId: string, request: SearchRecordingsRequest) => {
        return Promise.resolve({ recordings: recordingSubset, pagination });
      }
    );
    return;
  }

  vi.spyOn(PreClient.prototype, 'getRecordings').mockImplementation(
    async (xUserId: string, req: SearchRecordingsRequest) => {
      return Promise.resolve({ recordings: mockRecordings, pagination: mockPagination });
    }
  );
}

export function mockGetAudit(audit?: Audit) {
  if (audit !== undefined) {
    vi.spyOn(PreClient.prototype, 'getAudit').mockImplementation(async (xUserId: string, id: string) => {
      return Promise.resolve(audit);
    });
    return;
  }
  vi.spyOn(PreClient.prototype, 'getAudit').mockImplementation(async (xUserId: string, id: string) => {
    return Promise.resolve(mockAuditLogs.find(r => r.id === id) || null);
  });
}

export function mockGetUsersByCourt(users?: UserBasicAccessInfo[]) {
  if (users !== undefined) {
    vi.spyOn(PreClient.prototype, 'getUsersByCourt').mockImplementation(
      async (xUserId: string, requestedCourtId: string) => {
        return Promise.resolve(users);
      }
    );
    return;
  }
}

export function mockGetCourtIdsAndNames(courtMap?: Map<string, string>) {
  if (courtMap !== undefined) {
    vi.spyOn(PreClient.prototype, 'getCourtIdsAndNames').mockImplementation(async (xUserId: string) => {
      return Promise.resolve(courtMap);
    });
    return;
  }
}

export function mockGetRoles(roles?: Role[]) {
  if (roles !== undefined) {
    vi.spyOn(PreClient.prototype, 'getRoles').mockImplementation(async (xUserId: string) => {
      return Promise.resolve(roles);
    });
    return;
  }
}

export function mockGetAuditLogs(auditLogs?: Audit[], page: number = 0) {
  if (auditLogs !== undefined) {
    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(auditLogs.length / 10),
      totalElements: auditLogs.length,
      size: 10,
    } as Pagination;
    const auditLogsSubset = auditLogs.slice(page * 10, (page + 1) * 10);

    vi.spyOn(PreClient.prototype, 'getAuditLogs').mockImplementation(
      async (xUserId: string, request: SearchAuditLogsRequest) => {
        return Promise.resolve({ auditLogs: auditLogsSubset, pagination });
      }
    );
    return;
  }

  vi.spyOn(PreClient.prototype, 'getAuditLogs').mockImplementation(
    async (xUserId: string, req: SearchAuditLogsRequest) => {
      return Promise.resolve({ auditLogs: mockAuditLogs, pagination: mockPagination });
    }
  );
}

export const mockPutAudit = () => {
  vi.spyOn(PreClient.prototype, 'putAudit').mockImplementation(async (xUserId: string, request: PutAuditRequest) => {
    return Promise.resolve({
      status: 201,
      statusText: 'CREATED',
    } as AxiosResponse);
  });
};

export function mockGetLatestTermsAndConditions(data?: Terms) {
  if (data !== undefined) {
    vi.spyOn(PreClient.prototype, 'getLatestTermsAndConditions').mockImplementation(async () => {
      return Promise.resolve(data);
    });
  }
}

export function mockAcceptTermsAndConditions() {
  vi.spyOn(PreClient.prototype, 'acceptTermsAndConditions').mockImplementation(
    async (xUserId: string, termsId: string) => {
      return Promise.resolve();
    }
  );
}

export function mockGetRecordingPlaybackData(data?: RecordingPlaybackData | null) {
  if (data !== undefined) {
    vi.spyOn(PreClient.prototype, 'getRecordingPlaybackDataMk').mockImplementation(
      async (xUserId: string, id: string) => {
        return Promise.resolve(data);
      }
    );
    return;
  }

  vi.spyOn(PreClient.prototype, 'getRecordingPlaybackDataMk').mockImplementation(
    async (xUserId: string, id: string) => {
      return Promise.resolve({
        hls_url: 'https://streaming.example.test/playlist.m3u8',
        token: 'mock-token',
        src: 'https://streaming.example.test/playlist.m3u8',
        type: 'application/vnd.apple.mpegurl',
        protectionInfo: [],
      } as RecordingPlaybackData);
    }
  );
}

export function mockGetCourts(courts?: Court[], page: number = 0) {
  if (courts !== undefined) {
    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(courts.length / 10),
      totalElements: courts.length,
      size: 10,
    } as Pagination;
    const courtSubset = courts.slice(page * 10, (page + 1) * 10);

    vi.spyOn(PreClient.prototype, 'getCourtsWithPagination').mockImplementation(
      async (xUserId: string, request: PaginatedRequest) => {
        return Promise.resolve({ courts: courtSubset, pagination });
      }
    );
    return;
  }

  vi.spyOn(PreClient.prototype, 'getCourtsWithPagination').mockImplementation(
    async (xUserId: string, req: PaginatedRequest) => {
      return Promise.resolve({ courts: mockCourts, pagination: mockPagination });
    }
  );
}

export function mockGetLiveEvents() {
  vi.spyOn(PreClient.prototype, 'getLiveEvents').mockImplementation(async (xUserId: string) => {
    return Promise.resolve(mockLiveEvents);
  });
}

export function reset() {
  vi.spyOn(PreClient.prototype, 'getRecording').mockRestore();
  vi.spyOn(PreClient.prototype, 'getRecordings').mockRestore();
  vi.spyOn(PreClient.prototype, 'getRecordingPlaybackDataMk').mockRestore();
  vi.spyOn(PreClient.prototype, 'getCourtsWithPagination').mockRestore();
  vi.spyOn(PreClient.prototype, 'getAuditLogs').mockRestore();
  vi.spyOn(PreClient.prototype, 'getAudit').mockRestore();
}
