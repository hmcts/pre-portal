import { mockGetCourtIdsAndNames, mockGetRoles, mockGetUsersByCourt } from '../../../mock-api';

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

import { PreClient } from '../../../../main/services/pre-api/pre-client';
import { SessionUser } from '../../../../main/services/session-user/session-user';
import express from 'express';
import request from 'supertest';
import { mockeduser } from '../../test-helper';

import offboarding from '../../../../main/routes/users/offboarding';
import { Role } from '../../../../main/services/pre-api/types';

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

describe('offboarding route', () => {
  beforeEach(() => {
    vi.mocked(SessionUser.getLoggedInUserProfile).mockReturnValue(mockeduser);
    vi.mocked(SessionUser.isLoggedInSuperUser).mockReturnValue(true);
    vi.mocked(SessionUser.getLoggedInUserBrowseId).mockResolvedValue('admin-123');

    const mockUser = {
      first_name: 'Joe',
      last_name: 'Bloggs',
      email: 'joe.bloggs@example.com',
      user_id: '12345',
      access: {
        court_id: '1abc2',
        last_access: '2026-01-01T12:00:00Z',
        role_name: 'Admin',
        active: true,
      },
    };

    mockGetUsersByCourt([mockUser]);
    mockGetCourtIdsAndNames(new Map([['1abc2', 'Example Court']]));

    let mockRoles: Role[] = [
      {
        id: 'A1',
        name: 'Admin',
      },
    ];
    mockGetRoles(mockRoles);
  });

  test('Users not visible until court is selected', async () => {
    const app = express();
    new Nunjucks(false).enableFor(app);
    offboarding(app);
    const response = await request(app).get('/user-admin/offboarding');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('User Management');
    expect(response.text).toContain('Choose court name');
    expect(response.text).toContain('Example Court');
    expect(response.text).toContain('No users found.');
  });

  test('Users visible when court is selected', async () => {
    const app = express();
    new Nunjucks(false).enableFor(app);

    offboarding(app);

    const response = await request(app).get('/user-admin/offboarding?courtId=1abc2');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('User Management');
    expect(response.text).not.toContain('No users found.');

    expect(response.text).toContain('<option value="1abc2">Example Court</option>');
    expect(response.text).toContain('Joe Bloggs');

    const adminOption = response.text.match(/<option[^>]*value="A1"[^>]*>/)?.[0] ?? '';
    expect(adminOption).toBeTruthy();
    expect(adminOption).toContain('disabled');
    expect(adminOption).toContain('selected');
  });

  test('GET roles empty -> 400', async () => {
    vi.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    vi.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    vi.spyOn(PreClient.prototype, 'getCourtIdsAndNames').mockResolvedValue(new Map());
    vi.spyOn(PreClient.prototype, 'getRoles').mockResolvedValue([]);

    const app = express();
    new Nunjucks(false).enableFor(app);

    offboarding(app);

    const res = await request(app).get('/user-admin/offboarding');
    expect(res.status).toBe(404);
    expect(res.text).toContain('No roles found');
  });

  test('POST missing required fields -> 400', async () => {
    vi.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    vi.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    new Nunjucks(false).enableFor(app);

    offboarding(app);

    const res = await request(app).post('/user-admin/offboarding').send({ userId: '', courtId: '1', roleId: '2' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing required fields');
  });

  test('POST success calls putUserAccess + redirects with courtId', async () => {
    vi.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    vi.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    vi.spyOn(PreClient.prototype, 'getCourtIdsAndNames').mockResolvedValue(new Map());
    vi.spyOn(PreClient.prototype, 'getRoles').mockResolvedValue([]);
    const putUserAccessSpy = vi.spyOn(PreClient.prototype, 'putUserAccess').mockResolvedValue({} as any);

    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    new Nunjucks(false).enableFor(app);

    offboarding(app);

    const res = await request(app).post('/user-admin/offboarding').send({
      userId: 'u1',
      courtId: 'c1',
      roleId: 'r1',
      active: true,
    });

    expect(putUserAccessSpy).toHaveBeenCalledWith('super-user-access-id', {
      user_id: 'u1',
      court_id: 'c1',
      role_id: 'r1',
      active: true,
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/user-admin/offboarding?courtId=c1');
  });
});
