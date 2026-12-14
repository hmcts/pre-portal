import { AccessStatus } from '../../types/access-status';
import { TermsNotAcceptedError } from '../../types/errors';
import { Terms } from '../../types/terms';
import { UserProfile } from '../../types/user-profile';
import { RedisService } from '../../app/redis/RedisService';
import { LiveEvent } from '../../types/live-event';
import {
  Audit,
  CaptureSession,
  Court as ApiCourt,
  EditRequest,
  PaginatedRequest,
  Pagination,
  PutAuditRequest,
  PutUserAccessRequest,
  Recording,
  RecordingPlaybackData,
  Role,
  SearchAuditLogsRequest,
  SearchEditsRequest,
  SearchRecordingsRequest,
} from './types';

import { Logger } from '@hmcts/nodejs-logging';
import axios, { AxiosResponse } from 'axios';
import FormData from 'form-data';
import config from 'config';
import { HealthResponse } from '../../types/health';
import { Court } from '../../types/court';
import qs from 'qs';
import { UpdateUser } from '../../types/update-user';
import { UserBasicAccessInfo } from '../../types/user-by-court';
import { formatDateToDDMMYYYY } from '../../utils/convert-date';

export class PreClient {
  logger = Logger.getLogger('pre-client');
  private readonly redisService = new RedisService();
  private redisClient: any;

  public setRedisClientForTest(mockClient: any) {
    this.redisClient = mockClient;
  }

  public async init() {
    const redisHost = config.get('session.redis.host') as string;
    const redisKey = config.get('session.redis.key') as string;
    await this.initializeRedisClient(redisHost, redisKey);
  }

  private async initializeRedisClient(redisHost: string, redisKey: string) {
    try {
      this.redisClient = await this.redisService.getClient(redisHost, redisKey, this.logger);
      this.logger.info('Redis client initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Redis client:', error);
    }
  }

  private extractPaginationAndData<T>(response: any, embeddedKey: string): { data: T[]; pagination: Pagination } {
    const pagination: Pagination = {
      currentPage: response.data.page.number,
      totalPages: response.data.page.totalPages,
      totalElements: response.data.page.totalElements,
      size: response.data.page.size,
    };

    const data: T[] = response.data.page.totalElements === 0 ? [] : (response.data._embedded[embeddedKey] as T[]);

    return { data, pagination };
  }

  public createPagination(
    pagination: Pagination,
    url: string,
    pageTitle: string,
    resourceLength: number,
    queryString?: { name: string; value: string } | null
  ): {
    paginationLinks: {
      previous: {};
      next: {};
      items: ({ href: string; number: number; current: boolean } | { ellipsis: boolean })[];
    };
    title: string;
  } {
    const paginationLinks = {
      previous: {},
      next: {},
      items: [] as ({ href: string; number: number; current: boolean } | { ellipsis: boolean })[],
    };

    const buildPageUrl = (page: number) => {
      const params = new URLSearchParams({ page: page.toString() });
      let pageUrl = `/${url}`;

      if (queryString) {
        params.set(queryString.name, queryString.value);
      }

      pageUrl = `${pageUrl}?${params.toString()}`;

      return pageUrl;
    };

    // Add previous link if not on the first page
    if (pagination.currentPage > 0) {
      paginationLinks.previous = {
        href: buildPageUrl(pagination.currentPage - 1),
      };
    }

    // Add next link if not on the last page
    if (pagination.currentPage < pagination.totalPages - 1) {
      paginationLinks.next = {
        href: buildPageUrl(pagination.currentPage + 1),
      };
    }

    // Always add the first page
    paginationLinks.items.push({
      href: buildPageUrl(0),
      number: 1,
      current: 0 === pagination.currentPage,
    });

    // Add an ellipsis after the first page if the 2nd page is not in the window
    if (pagination.currentPage > 3) {
      paginationLinks.items.push({ ellipsis: true });
    }

    // Add the pages immediately 2 before and 2 after the current page to create a rolling window of 5 pages
    for (
      let i = Math.max(1, pagination.currentPage - 2);
      i <= Math.min(pagination.currentPage + 2, pagination.totalPages - 2);
      i++
    ) {
      paginationLinks.items.push({
        href: buildPageUrl(i),
        number: i + 1,
        current: i === pagination.currentPage,
      });
    }

    // Add an ellipsis before the last page if the 2nd last page is not in the window
    if (pagination.currentPage < pagination.totalPages - 4) {
      paginationLinks.items.push({ ellipsis: true });
    }

    // Add the last page if there is more than one page (don't repeat the first page)
    if (pagination.totalPages > 1) {
      paginationLinks.items.push({
        href: buildPageUrl(pagination.totalPages - 1),
        number: pagination.totalPages,
        current: pagination.totalPages - 1 === pagination.currentPage,
      });
    }

    let title = pageTitle;
    if (resourceLength > 0) {
      title = `${pageTitle} ${pagination.currentPage * pagination.size + 1} to ${Math.min(
        (pagination.currentPage + 1) * pagination.size,
        pagination.totalElements
      )} of ${pagination.totalElements}`;
    }
    return { paginationLinks, title };
  }

  public async healthCheck(): Promise<AxiosResponse<HealthResponse>> {
    try {
      return await axios.get<HealthResponse>('/health');
    } catch (error) {
      this.logger.error('Health check failed:', error);
      throw error;
    }
  }

  public async putAudit(xUserId: string, request: PutAuditRequest): Promise<AxiosResponse> {
    try {
      return await axios.put('/audit/' + request.id, request, {
        headers: {
          'X-User-Id': xUserId,
        },
      });
    } catch (e) {
      this.logger.error(e.message);
      throw e;
    }
  }

  public async putUserAccess(xUserId: string, request: PutUserAccessRequest): Promise<AxiosResponse> {
    const logger = Logger.getLogger('put-user-access');
    try {
      logger.info('About to call: PUT /users/access/' + request.user_id, { request });
      return await axios.put('/users/access/' + request.user_id, request, {
        headers: {
          'X-User-Id': xUserId,
        },
      });
    } catch (e) {
      this.logger.error(e.message);
      throw e;
    }
  }

  public async getUserByClaimEmail(email: string): Promise<UserProfile> {
    let userProfile: UserProfile;
    try {
      userProfile = await this.getUserByEmail(email);
    } catch (e) {
      this.logger.error(e.message);
      throw new Error('User has not been invited to the portal');
    }

    if (
      !userProfile.portal_access ||
      (Array.isArray(userProfile.portal_access) && userProfile.portal_access.length === 0)
    ) {
      const invitedUser = await this.isInvitedUser(email);
      if (!invitedUser) {
        throw new Error(
          'User access is not available at this time. Please confirm with support if access is expected.'
        );
      }
      try {
        await this.redeemInvitedUser(email);
        userProfile = await this.getUserByEmail(email);
      } catch (e) {
        throw new Error('Error redeeming user invitation: ' + email);
      }
    } else if (userProfile.portal_access[0].status === AccessStatus.INACTIVE) {
      throw new Error('User is not active: ' + email);
    }

    return userProfile;
  }

  public async isInvitedUser(email: string): Promise<boolean> {
    try {
      const response = await axios.get('/invites', {
        params: {
          email,
          status: AccessStatus.INVITATION_SENT,
        },
      });
      return response.data.page.totalElements > 0;
    } catch (e) {
      this.logger.error(e.message);
      return false;
    }
  }

  public async redeemInvitedUser(email: string): Promise<void> {
    await axios.post(
      '/invites/redeem',
      {},
      {
        params: {
          email,
        },
      }
    );
  }

  public async getUsersByCourt(xUserId: string, requestedCourtId: string): Promise<UserBasicAccessInfo[]> {
    const response: AxiosResponse = await axios.get('/users/by-court/' + requestedCourtId, {
      headers: { 'X-User-Id': xUserId },
    });

    return this.mapUserBasicInfo(response, requestedCourtId);
  }

  public async getUserByEmail(email: string): Promise<UserProfile> {
    const response = await axios.get('/users/by-email/' + encodeURIComponent(email));
    // check if this is a cjsm email
    const data = response.data as UserProfile;
    this.logger.info('Fetched user by email: ' + email);
    if (
      email.toLowerCase().endsWith('.cjsm.net') &&
      data.user.alternative_email?.toLowerCase() == email.toLowerCase() &&
      data.portal_access.length > 0
    ) {
      this.logger.info('CJSM email detected for user: ' + this.obfuscateEmail(email));
      // update the user
      data.user.alternative_email = data.user.email;
      data.user.email = email.toLowerCase();
      await this.updateUser(UpdateUser.fromUserProfile(data));
      this.logger.info('Updated user email to CJSM email for user: ' + this.obfuscateEmail(email));
    }
    return data;
  }

  private async updateUser(user: UpdateUser) {
    // PUT to API
    await axios.put('/users/' + user.id, user, {
      headers: {
        'X-User-Id': config.get('pre.portalXUserId') as string,
      },
    });
  }

  private obfuscateEmail(email: string): string {
    const [localPart, domain] = email.split('@');
    const obfuscatedLocalPart =
      localPart.length <= 2
        ? localPart[0] + '*'
        : localPart[0] + '*'.repeat(localPart.length - 2) + localPart.slice(-1);
    return `${obfuscatedLocalPart}@${domain}`;
  }

  public async getActiveUserByEmail(email: string): Promise<UserProfile> {
    const userProfile = await this.getUserByEmail(email);
    if (!userProfile.portal_access || userProfile.portal_access.length === 0) {
      throw new Error('User does not have access to the portal: ' + email);
    } else if (userProfile.portal_access[0].status === AccessStatus.INACTIVE) {
      throw new Error('User is not active: ' + email);
    } else if (!userProfile.terms_accepted || !userProfile.terms_accepted['PORTAL']) {
      throw new TermsNotAcceptedError(email);
    }
    return userProfile;
  }

  public async getRecordings(
    xUserId: string,
    request: SearchRecordingsRequest
  ): Promise<{ recordings: Recording[]; pagination: Pagination }> {
    this.logger.debug('Getting recordings with request: ' + JSON.stringify(request));

    try {
      const response = await axios.get('/recordings', {
        headers: {
          'X-User-Id': xUserId,
        },
        params: request,
      });

      const { data, pagination } = this.extractPaginationAndData<Recording>(response, 'recordingDTOList');
      return { recordings: data, pagination };
    } catch (e) {
      // log the error
      this.logger.info('path', e.response?.request.path);
      this.logger.info('res headers', e.response?.headers);
      this.logger.info('data', e.response?.data);
      // rethrow the error for the UI
      throw e;
    }
  }

  public async getEditRequests(
    xUserId: string,
    request: SearchEditsRequest
  ): Promise<{ edits: EditRequest[]; pagination: Pagination }> {
    this.logger.debug('Getting edit requests with request: ' + JSON.stringify(request));

    try {
      const response = await axios.get('/edits', {
        headers: {
          'X-User-Id': xUserId,
        },
        params: request,
      });

      const { data, pagination } = this.extractPaginationAndData<EditRequest>(response, 'editRequestDTOList');
      return { edits: data, pagination };
    } catch (e) {
      this.logger.info('path', e.response?.request.path);
      this.logger.info('res headers', e.response?.headers);
      this.logger.info('data', e.response?.data);
      // rethrow the error for the UI
      throw e;
    }
  }

  public async getRecording(xUserId: string, id: string): Promise<Recording | null> {
    try {
      const response = await axios.get(`/recordings/${id}`, {
        headers: {
          'X-User-Id': xUserId,
        },
      });

      return response.data as Recording;
    } catch (e) {
      // handle 403 and 404 the same so we don't expose the existence of recordings
      if (e.response?.status === 404 || e.response?.status === 403) {
        return null;
      }

      throw e;
    }
  }

  public async getRecordingPlaybackDataMk(xUserId: string, id: string): Promise<RecordingPlaybackData | null> {
    try {
      const response = await axios.get(`/media-service/vod?recordingId=${id}`, {
        headers: {
          'X-User-Id': xUserId,
        },
      });

      return response.data as RecordingPlaybackData;
    } catch (e) {
      if (e.response?.status === 404) {
        return null;
      }

      this.logger.error(e.message);
      throw e;
    }
  }

  public async getLatestTermsAndConditions(): Promise<Terms> {
    try {
      const response = await axios.get('/portal-terms-and-conditions/latest');
      return response.data as Terms;
    } catch (e) {
      this.logger.error(e.message);
      throw e;
    }
  }

  public async acceptTermsAndConditions(xUserId: string, termsId: string): Promise<void> {
    const response = await axios.post(`/accept-terms-and-conditions/${termsId}`, null, {
      headers: {
        'X-User-Id': xUserId,
      },
    });
    if (response.status.toString().substring(0, 1) !== '2') {
      throw new Error('Failed to accept terms and conditions');
    }
  }

  public async getLiveEvents(xUserId: string): Promise<LiveEvent[]> {
    try {
      if (!this.redisClient) {
        this.logger.warn('Redis client is not available, fetching live events from API');
        return this.fetchLiveEventsFromAPI(xUserId);
      }

      const cacheKey = `live-events-${xUserId}`;
      const cachedEvents = await this.redisClient.get(cacheKey);

      if (cachedEvents) {
        this.logger.info('Returning cached live events');
        return JSON.parse(cachedEvents) as LiveEvent[];
      }

      this.logger.info('Fetching live events from API...');
      const liveEvents = await this.fetchLiveEventsFromAPI(xUserId);

      await this.redisClient.setEx(cacheKey, 30, JSON.stringify(liveEvents));
      this.logger.info('Live events cached successfully');

      return liveEvents;
    } catch (e) {
      this.logger.error('Error fetching live events:', e);
      throw new Error(`Failed to fetch live events: ${e.message || e}`);
    }
  }

  private async fetchLiveEventsFromAPI(xUserId: string): Promise<LiveEvent[]> {
    const response = await axios.get('/media-service/live-events', {
      headers: { 'X-User-Id': xUserId },
    });
    return response.data as LiveEvent[];
  }

  public async fetchBookingCaseReferenceForDate(xUserId: string, dateToday: string): Promise<Map<string, string>> {
    try {
      const response = await axios.get('/bookings', {
        headers: { 'X-User-Id': xUserId },
        params: { size: 100, scheduledFor: dateToday },
      });

      let bookingsList = response.data._embedded?.['bookingDTOList'];

      let bookingCaseReferenceMap = new Map<string, string>();
      for (const booking of bookingsList) {
        if (!booking.case_dto) {
          this.logger.warn('Skipping booking without case_dto...' + JSON.stringify(booking.id));
        }
        if (!booking.case_dto?.reference) {
          this.logger.warn('Skipping booking without case reference...' + JSON.stringify(booking.id));
        }
        bookingCaseReferenceMap.set(booking.id, booking.case_dto?.reference);
      }
      return bookingCaseReferenceMap;
    } catch (e) {
      throw new Error(`Failed to fetch booking case reference: ${e.message || e}`);
    }
  }

  public async fetchCaptureSessionsForToday(xUserId: string): Promise<CaptureSession[]> {
    try {
      const dateToday = new Date().toISOString().split('T')[0];

      const response = await axios.get('/capture-sessions', {
        headers: { 'X-User-Id': xUserId },
        params: { size: 100, scheduledFor: dateToday },
      });

      let captureSessionsList = response.data._embedded?.['captureSessionDTOList'];

      return captureSessionsList as CaptureSession[];
    } catch (e) {
      throw new Error(`Failed to fetch capture sessions: ${e.message || e}`);
    }
  }

  public async getCaptureSession(liveEventId: string, xUserId: string): Promise<CaptureSession> {
    try {
      function formatToUUID(liveEventId) {
        if (liveEventId.length !== 32) {
          throw new Error('Invalid liveEventId length');
        }
        return liveEventId.replace(
          /([a-f0-9]{8})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{12})/,
          '$1-$2-$3-$4-$5'
        );
      }

      const formattedUUID = formatToUUID(liveEventId);

      const response = await axios.get(`/capture-sessions/${formattedUUID}`, {
        headers: { 'X-User-Id': xUserId },
      });
      return response.data as CaptureSession;
    } catch (e) {
      this.logger.error(e.message);
      throw e;
    }
  }

  public async postEditsFromCsv(xUserId: string, sourceRecordingId: string, csvFile: Buffer): Promise<AxiosResponse> {
    try {
      const formData = new FormData();
      formData.append('file', csvFile, {
        filename: 'upload.csv',
        contentType: 'text/csv',
      });

      return await axios.post(`/edits/from-csv/${sourceRecordingId}`, formData, {
        headers: {
          'X-User-Id': xUserId,
          ...formData.getHeaders(),
        },
        maxBodyLength: 2 * 1024 * 1024, // 2 MB,
      });
    } catch (e) {
      if (e.response?.status === 400 || e.response?.status === 404) {
        throw new Error(e.response?.data?.message);
      }
      throw e;
    }
  }

  public async getMigrationRecords(
    xUserId: string,
    caseReference?: string,
    witnessName?: string,
    defendantName?: string,
    courtReference?: string,
    status?: string,
    createDateFrom?: string,
    createDateTo?: string,
    reasonIn?: string[],
    page?: number,
    size?: number,
    sort?: string
  ): Promise<{ records: any[]; pagination: Pagination }> {
    try {
      const queryParams: Record<string, any> = {};

      if (caseReference) queryParams.caseReference = caseReference;
      if (witnessName) queryParams.witnessName = witnessName;
      if (defendantName) queryParams.defendantName = defendantName;
      if (courtReference) queryParams.courtReference = courtReference;
      const statusMap: Record<string, string> = {
        Unresolved: 'FAILED',
        Resolved: 'RESOLVED',
        Pending: 'PENDING',
      };
      if (status) queryParams.status = statusMap[status] || status.toUpperCase();
      if (createDateFrom) queryParams.createDateFrom = createDateFrom;
      if (createDateTo) queryParams.createDateTo = createDateTo;

      if (reasonIn) queryParams.reasonIn = reasonIn;
      if (page !== undefined) queryParams.page = page;
      if (size !== undefined) queryParams.size = size;

      if (sort) queryParams.sort = sort;

      const VfFailureReasonMap: Record<string, string> = {
        Incomplete_Data: 'INCOMPLETE_DATA',
        Invalid_Format: 'INVALID_FORMAT',
        Not_Most_Recent: 'NOT_MOST_RECENT',
        Raw_Files: 'RAW_FILES',
        Pre_Go_Live: 'PRE_GO_LIVE',
        Pre_Existing: 'PRE_EXISTING',
        Validation_Failed: 'VALIDATION_FAILED',
        Alternative_Available: 'ALTERNATIVE_AVAILABLE',
        General_Error: 'GENERAL_ERROR',
        Case_Closed: 'CASE_CLOSED',
        Test: 'TEST',
      };

      function mapReasonsToEnum(reasons?: string[]): string[] | undefined {
        if (!reasons || reasons.length === 0) return undefined;
        return reasons.map(r => VfFailureReasonMap[r] || r);
      }

      if (reasonIn && reasonIn.length > 0) {
        queryParams.reasonIn = mapReasonsToEnum(reasonIn);
      }

      this.logger.info('Final queryParams.reasonIn:', queryParams.reasonIn);

      const response = await axios.get('/vf-migration-records', {
        headers: { 'X-User-Id': xUserId },
        params: queryParams,
        paramsSerializer: params => qs.stringify(params, { arrayFormat: 'repeat' }),
      });

      const pagination = {
        currentPage: response.data['page']['number'],
        totalPages: response.data['page']['totalPages'],
        totalElements: response.data['page']['totalElements'],
        size: response.data['page']['size'],
      } as Pagination;
      const records =
        pagination.totalElements === 0 ? [] : (response.data['_embedded']?.['vfMigrationRecordDTOList'] as any[]);

      return { records, pagination };
    } catch (e: any) {
      console.error('Error fetching migration records', {
        path: e.response?.request?.path,
        status: e.response?.status,
        data: e.response?.data,
      });
      throw e;
    }
  }

  public async submitMigrationRecords(xUserId: string): Promise<void> {
    try {
      await axios.post('/vf-migration-records/submit', null, {
        headers: {
          'X-User-Id': xUserId,
        },
      });
    } catch (e: any) {
      this.logger.info('submitMigrationRecords error path:', e.response?.request?.path);
      this.logger.info('res headers:', e.response?.headers);
      this.logger.info('data:', e.response?.data);
      throw e;
    }
  }

  public async updateMigrationRecord(xUserId: string, recordId: string, dto: any): Promise<void> {
    this.logger.debug('dto', JSON.stringify(dto));
    try {
      await axios.put(`/vf-migration-records/${recordId}`, dto, {
        headers: {
          'X-User-Id': xUserId,
        },
      });
    } catch (e: any) {
      this.logger.info('updateMigrationRecord error path:', e.response?.request?.path);
      this.logger.info('res headers:', e.response?.headers);
      this.logger.info('data:', e.response?.data);
      throw e;
    }
  }

  public async getAuditLogs(
    xUserId: string,
    request: SearchAuditLogsRequest
  ): Promise<{ auditLogs: Audit[]; pagination: Pagination }> {
    this.logger.debug('Getting audit logs');

    try {
      const response = await axios.get('/audit', {
        headers: {
          'X-User-Id': xUserId,
        },
        params: request,
      });

      const pagination = {
        currentPage: response.data['page']['number'],
        totalPages: response.data['page']['totalPages'],
        totalElements: response.data['page']['totalElements'],
        size: response.data['page']['size'],
      } as Pagination;
      const auditLogs =
        response.data['page']['totalElements'] === 0 ? [] : (response.data['_embedded']['auditDTOList'] as Audit[]);

      return { auditLogs, pagination };
    } catch (e) {
      // log the error
      this.logger.info('path', e.response?.request.path);
      this.logger.info('res headers', e.response?.headers);
      this.logger.info('data', e.response?.data);
      // rethrow the error for the UI
      throw e;
    }
  }

  public async getRoles(xUserId: string): Promise<Role[] | null> {
    try {
      const response = await axios.get('/roles', {
        headers: {
          'X-User-Id': xUserId,
        },
      });
      return response.data as any;
    } catch (e) {
      this.logger.error(e);
      throw e;
    }
  }

  public async getAudit(xUserId: string, id: string): Promise<Audit | null> {
    try {
      const response = await axios.get('/audit/' + id, {
        headers: {
          'X-User-Id': xUserId,
        },
      });

      return response.data as Audit;
    } catch (e) {
      if (e.response?.status === 404) {
        return null;
      }
      this.logger.error(e);
      throw e;
    }
  }

  public async getCourts(xUserId: string, page: number = 0, size: number = 50): Promise<any> {
    const response = await axios.get(`/courts`, {
      headers: { 'X-User-Id': xUserId },
      params: { page, size },
    });

    return response.data as Court[];
  }

  public async getCourtsWithPagination(
    xUserId: string,
    request: PaginatedRequest
  ): Promise<{ courts: ApiCourt[]; pagination: Pagination }> {
    this.logger.debug('Getting courts with request: ' + JSON.stringify(request));

    try {
      const response = await axios.get('/courts', {
        headers: {
          'X-User-Id': xUserId,
        },
        params: request,
      });

      const pagination = {
        currentPage: response.data['page']['number'],
        totalPages: response.data['page']['totalPages'],
        totalElements: response.data['page']['totalElements'],
        size: response.data['page']['size'],
      } as Pagination;
      const courts =
        response.data['page']['totalElements'] === 0 ? [] : (response.data['_embedded']['courtDTOList'] as ApiCourt[]);

      return { courts, pagination };
    } catch (e) {
      // log the error
      this.logger.info('path', e.response?.request.path);
      this.logger.info('res headers', e.response?.headers);
      this.logger.info('data', e.response?.data);
      // rethrow the error for the UI
      throw e;
    }
  }

  public async getCourtIdsAndNames(xUserId: string): Promise<Map<string, string>> {
    let page = 0;
    let hasNext = true;
    const courtIdAndNameMap = new Map<string, string>();

    while (hasNext) {
      const courtsResponse = await this.getCourts(xUserId, page, 100);
      const courtList: Court[] = courtsResponse?._embedded?.courtDTOList ?? [];

      for (const court of courtList) {
        if (court.id !== undefined && court.id !== null && court.name) {
          courtIdAndNameMap.set(String(court.id), court.name);
        }
      }

      hasNext = Boolean(courtsResponse?._links?.next) && courtList.length > 0;
      page++;
    }

    return new Map<string, string>(
      [...courtIdAndNameMap.entries()].sort(([, nameA], [, nameB]) => nameA.localeCompare(nameB))
    );
  }

  public mapUserBasicInfo(response: AxiosResponse, requestedCourtId: string): UserBasicAccessInfo[] {
    const users = response.data ?? [];
    if (users.length === 0) {
      return [];
    }
    return users.flatMap(
      (user: { id: string; app_access: any[]; first_name: string; last_name: string; email: string }) => {
        if (!user.app_access || user.app_access.length === 0) {
          return [];
        }

        const matchingAccess = user.app_access.find(access => access.court?.id === requestedCourtId);

        if (!matchingAccess) {
          return [];
        }

        const lastAccess: string = formatDateToDDMMYYYY(matchingAccess.last_access) || 'None recorded';

        const mappedUser: UserBasicAccessInfo = {
          user_id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
          email: user.email,
          access: {
            court_id: matchingAccess.court.id,
            last_access: lastAccess,
            role_name: matchingAccess.role.name,
            active: matchingAccess.active,
          },
        };

        return [mappedUser];
      }
    );
  }
}
