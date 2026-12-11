import { PreClient } from '../pre-api/pre-client';
import { CaptureSession } from '../pre-api/types'; // Ensure this import is correct
import { SessionUser } from '../session-user/session-user';
import { UserLevel } from '../../types/user-level';
import { Request } from 'express';
import { Logger } from '@hmcts/nodejs-logging';

export class CaptureSessionService {
  logger = Logger.getLogger('capture-session-service');
  private readonly client: PreClient;
  private readonly user: string | undefined;

  constructor(req: Request, client: PreClient) {
    this.client = client;
    const loggedInUser = SessionUser.getLoggedInUserProfile(req);

    this.user = loggedInUser?.app_access?.find(role => role?.role?.name === UserLevel.SUPER_USER)?.id;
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
      const captureSessions: CaptureSession[] = await this.client.getCaptureSessionsToday(this.user);

      if (captureSessions.length === 0) {
        this.logger.info('No capture sessions found for this week.');
        return [];
      }

      let bookingInfo = new Map<string, string>();
      try {
        bookingInfo = await this.client.fetchBookingCaseReference(this.user, new Date().toISOString().split('T')[0]);
        this.logger.info('Booking info for today: ' + JSON.stringify(Array.from(bookingInfo.entries())));
      } catch (error) {
        this.logger.error('Error fetching booking info for today: ' + error);
      }

      return await Promise.all(
        captureSessions.map(async capSess => {
          const liveEventParts: string[] = capSess.live_output_url?.split('/');

          this.logger.info('Live event parts for today: ' + JSON.stringify(liveEventParts));
          this.logger.info('Live event length: ' + liveEventParts?.length);

          let liveEventId = 'Unknown ID';
          if (liveEventParts?.length > 4 && liveEventParts[0].startsWith('https:')) {
            //   Format:
            //   https://ep-default-live-pre-mkio-stg.uksouth-4.streaming.mediakind.com/f39e43c05df94510b9f9fda8da2d623e/index.qfm/manifest(format=m3u8-cmaf)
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
            liveEventId: liveEventId,
            caseReference: caseReference,
          };
        })
      );
    } catch (error) {
      throw new Error(`Failed to retrieve capture sessions for today: ${error}`);
    }
  }
}
