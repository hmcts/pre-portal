import { mockGetCaptureSessions, mockGetBookings, mockedCaptureSessions, mockedBookings } from '../../../mock-api';

vi.mock('express-openid-connect', () => {
  return {
    requiresAuth: vi.fn().mockImplementation(() => {
      return (req: any, res: any, next: any) => {
        next();
      };
    }),
  };
});

import { Nunjucks } from '../../../../main/modules/nunjucks';

import { describe, expect, test, vi, beforeEach } from 'vitest';

import { SessionUser } from '../../../../main/services/session-user/session-user';
import express from 'express';
import request from 'supertest';
import { mockeduser } from '../../test-helper';

import captureSessions from '../../../../main/routes/support/capture-sessions';

vi.mock('../../../../main/middleware/admin-middleware', () => ({
  RequiresSuperUser: (_req: any, _res: any, next: any) => next(),
}));

vi.mock('@hmcts/nodejs-logging', () => ({
  Logger: {
    getLogger: vi.fn(() => ({ info: vi.fn(), error: vi.fn() })),
  },
}));

vi.mock('../../../../main/services/session-user/session-user', () => ({
  SessionUser: {
    getLoggedInUserPortalId: vi.fn(),
    getLoggedInUserBrowseId: vi.fn(),
    getLoggedInUserProfile: vi.fn(),
    getSuperUserId: vi.fn(),
    isLoggedInSuperUser: vi.fn(),
  },
}));

describe('capture-sessions route', () => {
  beforeEach(() => {
    vi.mocked(SessionUser.getLoggedInUserProfile).mockReturnValue(mockeduser);
    vi.mocked(SessionUser.isLoggedInSuperUser).mockReturnValue(true);
    vi.mocked(SessionUser.getLoggedInUserBrowseId).mockResolvedValue('admin-123');
  });

  test('Show all capture sessions for today', async () => {
    mockGetCaptureSessions(mockedCaptureSessions);
    mockGetBookings(mockedBookings);

    const app = express();
    new Nunjucks(false).enableFor(app);
    captureSessions(app);
    const response = await request(app).get('/support/capture-sessions');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('Capture Sessions Today');

    // Booking 1
    expect(response.text).toContain('booking-1');
    expect(response.text).toContain('f39e43c0-5df9-4510-b9f9-fda8da2d623e');
    expect(response.text).toContain('102-PR-1');
    expect(response.text).toContain('RECORDING_AVAILABLE');
    expect(response.text).toContain('102 Petty France');

    // Booking 2
    expect(response.text).toContain('booking-2');
    expect(response.text).toContain('abc123c0-5df9-4510-b9f9-fda8da2d623e');
    expect(response.text).toContain('TEST-2');
    expect(response.text).toContain('PROCESSING');
    expect(response.text).toContain('Test Court');
  });

  test('No relevant booking info returned', async () => {
    mockGetCaptureSessions(mockedCaptureSessions);
    let booking = { booking_id: 'whatever', case_reference: 'some-value' };
    mockGetBookings([booking]);

    const app = express();
    new Nunjucks(false).enableFor(app);
    captureSessions(app);
    const response = await request(app).get('/support/capture-sessions');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('Capture Sessions Today');

    // Booking 1
    expect(response.text).toContain('f39e43c0-5df9-4510-b9f9-fda8da2d623e');
    expect(response.text).toContain('RECORDING_AVAILABLE');
    expect(response.text).toContain('102 Petty France');
    expect(response.text).toContain('booking-1');

    // Booking 2
    expect(response.text).toContain('abc123c0-5df9-4510-b9f9-fda8da2d623e');
    expect(response.text).toContain('PROCESSING');
    expect(response.text).toContain('Test Court');
    expect(response.text).toContain('booking-2');

    // Case reference info missing because bookings returned from API don't match the capture sessions
    expect(response.text).not.toContain('102-PR-1');
    expect(response.text).not.toContain('TEST-2');
  });

  test('Empty table rendered if no capture sessions returned', async () => {
    mockGetCaptureSessions([]);

    let booking = { booking_id: 'whatever', case_reference: 'some-value' };
    mockGetBookings([booking]);

    const app = express();
    new Nunjucks(false).enableFor(app);
    captureSessions(app);
    const response = await request(app).get('/support/capture-sessions');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('Capture Sessions Today');
    expect(response.text).toContain('<td>No capture sessions found.</td>');
  });
});
