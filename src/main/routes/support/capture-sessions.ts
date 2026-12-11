import { Application } from 'express';
import { PreClient } from '../../services/pre-api/pre-client';
import { CaptureSessionService } from '../../services/support/capture-sessions';
import openidConnect from 'express-openid-connect';
import { RequiresSuperUser } from '../../middleware/admin-middleware';

export default function captureSessions(app: Application): void {
  app.get('/support/capture-sessions', openidConnect.requiresAuth(), RequiresSuperUser, async (req, res) => {
    const client = new PreClient();
    const service = new CaptureSessionService(req, client);
    const captureSessions = await service.getCaptureSessionsForToday();

    res.render('support/capture-sessions', {
      isSuperUser: true,
      captureSessions,
      request: req,
      pageUrl: req.url,
    });
  });

  app.put('/support/capture-sessions/trigger-registration/:captureSessionId', (req, res) => {
    const client = new PreClient();
    const service = new CaptureSessionService(req, client);

    if (!req.params.captureSessionId) {
      return res.status(400).send('Missing captureSessionId parameter');
    }

    try {
      return service.triggerReprocess(req.params.captureSessionId);
    } catch (error) {
      res.status(500).send(`Error triggering reprocessing: ${error.message}`);
    }
  });
}
