import { PreClient } from '../pre-api/pre-client';
import { CaptureSession } from '../pre-api/types'; // Ensure this import is correct
import { SessionUser } from '../session-user/session-user';
import { UserLevel } from '../../types/user-level';
import { Request } from 'express';
import { Logger } from '@hmcts/nodejs-logging';
import { AxiosResponse } from 'axios';

export class CaptureSessionService {
  logger = Logger.getLogger('capture-session-service');
  private readonly client: PreClient;
  private readonly user: string | undefined;

  constructor(req: Request, client: PreClient) {
    this.client = client;
    const loggedInUser = SessionUser.getLoggedInUserProfile(req);

    this.user = loggedInUser?.app_access?.find(role => role?.role?.name === UserLevel.SUPER_USER)?.id;
  }

  public async triggerReprocess(captureSessionId: any): Promise<AxiosResponse> {
    if (!this.user) {
      throw new Error('User not authorized to trigger reprocess.');
    }
    try {
      return await this.client.triggerReprocess(captureSessionId, this.user);
    } catch (error) {
      throw new Error(`Failed to trigger reprocess for capture session ${captureSessionId}: ${error}`);
    }
  }

  public async getCaptureSessionsForToday(): Promise<
    {
      captureSessionId: string;
      captureSessionStatus: string;
      court: string;
      bookingId: string;
      liveEventId: string;
      caseReference: string;
    }[]
  > {
    if (!this.user) {
      throw new Error('User not authorized to access live events.');
    }
    try {
      const captureSessions: CaptureSession[] = await this.client.fetchCaptureSessionsForToday(this.user);

      if (captureSessions.length === 0) {
        this.logger.info('No capture sessions found for this week.');
        return [];
      }

      let bookingInfo = new Map<string, string>();
      try {
        bookingInfo = await this.client.fetchBookingCaseReferenceForDate(
          this.user,
          new Date().toISOString().split('T')[0]
        );
      } catch (error) {
        // don't rethrow the error here, just log it and continue with an empty map
        this.logger.error('Error fetching booking info for today: ' + error);
      }

      return captureSessions.map(capSess => {
        const liveEventParts: string[] = capSess.live_output_url?.split('/');

        //   Format:
        //   https://ep-default-live-pre-mkio-stg.uksouth-4.streaming.mediakind.com/f39e43c05df94510b9f9fda8da2d623e/index.qfm/manifest(format=m3u8-cmaf)
        let liveEventId = 'Unknown ID';
        if (liveEventParts?.length > 4 && liveEventParts[0].startsWith('https:')) {
          liveEventId = liveEventParts[3];
        }

        const startTime = capSess.started_at?.split('T')[1];
        const hourAndMinuteTime = startTime?.split(':');
        const formattedStartTime = hourAndMinuteTime ? `${hourAndMinuteTime[0]}:${hourAndMinuteTime[1]}` : 'Unknown';

        const caseReference = bookingInfo.get(capSess.booking_id) || 'Unknown';

        return {
          captureSessionId: capSess.id,
          captureSessionStatus: capSess.status,
          startTime: formattedStartTime,
          court: capSess.court_name,
          bookingId: capSess.booking_id,
          liveEventId,
          caseReference,
        };
      });
    } catch (error) {
      throw new Error(`Failed to retrieve capture sessions for today: ${error}`);
    }
  }
}
