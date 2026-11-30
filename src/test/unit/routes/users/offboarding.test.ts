import { Nunjucks } from '../../../../main/modules/nunjucks';
import { mockGetCourtIdsAndNames, mockGetRoles, mockGetUsersByCourt } from '../../../mock-api';
import { Role } from '../../../../main/services/pre-api/types';
import { mockeduser } from '../../test-helper';
import { UserProfile } from '../../../../main/types/user-profile';
import { SessionUser } from '../../../../main/services/session-user/session-user';
import { PreClient } from '../../../../main/services/pre-api/pre-client';

jest.mock('express-openid-connect', () => {
  return {
    requiresAuth: jest.fn().mockImplementation(() => {
      return (req: any, res: any, next: any) => {
        next();
      };
    }),
  };
});
jest.mock('../../../../main/services/session-user/session-user', () => {
  return {
    SessionUser: {
      getLoggedInUserPortalId: jest.fn().mockImplementation((req: Express.Request) => {
        return '123';
      }),
      getLoggedInUserBrowseId: jest.fn().mockImplementation((req: Express.Request) => {
        return 'super-user-access-id';
      }),
      getLoggedInUserProfile: jest.fn().mockImplementation((req: Express.Request) => {
        return mockeduser as UserProfile;
      }),
      isLoggedInSuperUser: jest.fn().mockImplementation((req: Express.Request) => {
        return true;
      }),
    },
  };
});

describe('offboarding route', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    const app = require('express')();
    new Nunjucks(false).enableFor(app);

    let mockUser = {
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

    const offboarding = require('../../../../main/routes/users/offboarding').default;
    offboarding(app);
  });

  test('Users not visible until court is selected', async () => {
    const app = require('express')();
    new Nunjucks(false).enableFor(app);
    const request = require('supertest');

    const offboarding = require('../../../../main/routes/users/offboarding').default;
    offboarding(app);

    const response = await request(app).get('/user-admin/offboarding');
    expect(response.status).toEqual(200);
    expect(response.text).toContain('User Management');
    expect(response.text).toContain('Choose court name');
    expect(response.text).toContain('Example Court');
    expect(response.text).toContain('No users found.');
  });

  test('Users visible when court is selected', async () => {
    const app = require('express')();
    new Nunjucks(false).enableFor(app);
    const request = require('supertest');

    const offboarding = require('../../../../main/routes/users/offboarding').default;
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
    jest.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    jest.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    const MockPreClient = PreClient as jest.MockedClass<typeof PreClient>;
    MockPreClient.prototype.getCourtIdsAndNames = jest.fn().mockResolvedValue(new Map());
    MockPreClient.prototype.getRoles = jest.fn().mockResolvedValue([]);

    const app = require('express')();
    new Nunjucks(false).enableFor(app);
    const request = require('supertest');

    const offboarding = require('../../../../main/routes/users/offboarding').default;
    offboarding(app);

    const res = await request(app).get('/user-admin/offboarding');
    expect(res.status).toBe(404);
    expect(res.text).toContain('No roles found');
  });

  test('POST missing required fields -> 400', async () => {
    jest.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    jest.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    const express = require('express');
    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    new Nunjucks(false).enableFor(app);
    const request = require('supertest');

    const offboarding = require('../../../../main/routes/users/offboarding').default;
    offboarding(app);

    const res = await request(app).post('/user-admin/offboarding').send({ userId: '', courtId: '1', roleId: '2' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('Missing required fields');
  });

  test('POST success calls putUserAccess + redirects with courtId', async () => {
    jest.spyOn(SessionUser, 'isLoggedInSuperUser').mockReturnValue(true);
    jest.spyOn(SessionUser, 'getLoggedInUserBrowseId').mockResolvedValue('x1');

    const MockPreClient = PreClient as jest.MockedClass<typeof PreClient>;
    MockPreClient.prototype.getCourtIdsAndNames = jest.fn().mockResolvedValue(new Map());
    MockPreClient.prototype.getRoles = jest.fn().mockResolvedValue([]);
    MockPreClient.prototype.putUserAccess = jest.fn().mockResolvedValue(undefined);

    const express = require('express');
    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    new Nunjucks(false).enableFor(app);
    const request = require('supertest');

    const offboarding = require('../../../../main/routes/users/offboarding').default;
    offboarding(app);

    const res = await request(app).post('/user-admin/offboarding').send({
      userId: 'u1',
      courtId: 'c1',
      roleId: 'r1',
      active: true,
    });

    expect(MockPreClient.prototype.putUserAccess).toHaveBeenCalledWith('x1', {
      user_id: 'u1',
      court_id: 'c1',
      role_id: 'r1',
      active: true,
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/user-admin/offboarding?courtId=c1');
  });
});
