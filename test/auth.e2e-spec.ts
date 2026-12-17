import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { User } from '../src/users/user.entity.js';
import {
  type ApiErrorResponse,
  type RegisterResponse,
  type TokenPairResponse,
  buildRegisterPayload,
  clearUsersTable,
  createTestApp,
  registerUser,
  signExpiredAccessToken,
  signInvalidSecretAccessToken,
} from './api-test.helpers.js';

describe('Auth & Guard API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await clearUsersTable(app);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('registers a user, hashes secrets in DB, and omits them from response', async () => {
      const payload = buildRegisterPayload();

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send(payload)
        .expect(201);

      const body = response.body as RegisterResponse & Record<string, unknown>;

      expect(body.id).toBeTypeOf('number');
      expect(body.login).toBe(payload.login);
      expect(body.email).toBe(payload.email);
      expect(body.age).toBe(payload.age);
      expect(body.description).toBe(payload.description);
      expect(body.access_token).toBeTypeOf('string');
      expect(body.refresh_token).toBeTypeOf('string');
      expect(body).not.toHaveProperty('password');
      expect(body).not.toHaveProperty('passwordHash');
      expect(body).not.toHaveProperty('refreshTokenHash');

      const savedUser = await dataSource.getRepository(User).findOneByOrFail({
        id: body.id,
      });

      expect(savedUser.passwordHash).not.toBe(payload.password);
      expect(savedUser.passwordHash).toMatch(/^\$argon2/);
      expect(savedUser.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('returns 400 in unified error format for invalid body or extra fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          login: '   ',
          email: 'not-an-email',
          password: '123',
          age: -1,
          description: 'ok',
          extraField: 'forbidden',
        })
        .expect(400);

      const body = response.body as ApiErrorResponse;
      expect(body.statusCode).toBe(400);
      expect(body.error).toBe('Bad Request');
      expect(Array.isArray(body.message)).toBe(true);
      expect(body.message).toContain('Возраст не может быть меньше 0');
      expect(body.message).toContain('Поле extraField не допускается');

      const nonObjectResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send([])
        .expect(400);

      expect((nonObjectResponse.body as ApiErrorResponse).message).toContain(
        'Логин должен быть строкой',
      );

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(
          buildRegisterPayload({
            login: 'a'.repeat(65),
            email: `${'a'.repeat(245)}@example.test`,
          }),
        )
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ age: 131 }))
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ description: 'a'.repeat(1001) }))
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ password: 'a'.repeat(129) }))
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ password: '        ' }))
        .expect(400);
    });

    it('accepts age boundaries (0 and 130) and trims/lowercases strings', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send(
          buildRegisterPayload({
            login: '  alice_trimmed  ',
            email: '  Alice.Trim@Example.TEST  ',
            age: 0,
            description: '  hello description  ',
          }),
        )
        .expect(201);

      const body = response.body as RegisterResponse;
      expect(body.login).toBe('alice_trimmed');
      expect(body.email).toBe('alice.trim@example.test');
      expect(body.age).toBe(0);
      expect(body.description).toBe('hello description');

      await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ age: 130, description: 'b'.repeat(1000) }))
        .expect(201);
    });

    it('returns 409 when login or email is already taken (case-insensitive for email)', async () => {
      const { payload } = await registerUser(app, {
        email: 'CaseUser@Example.test',
      });

      const duplicateLoginRes = await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ login: payload.login }))
        .expect(409);

      expect((duplicateLoginRes.body as ApiErrorResponse).statusCode).toBe(409);

      const duplicateEmailRes = await request(app.getHttpServer())
        .post('/auth/register')
        .send(buildRegisterPayload({ email: 'caseuser@EXAMPLE.test' }))
        .expect(409);

      expect((duplicateEmailRes.body as ApiErrorResponse).statusCode).toBe(409);
    });

    it('allows re-registering with the same login and email after soft delete', async () => {
      const { payload, body: registered } = await registerUser(app, {
        login: 'reusable_login',
        email: 'reusable@example.test',
      });

      await request(app.getHttpServer())
        .delete('/users/me')
        .set('Authorization', `Bearer ${registered.access_token}`)
        .expect(204);

      const secondResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          ...payload,
          email: 'REUSABLE@EXAMPLE.TEST',
        })
        .expect(201);

      const recreated = secondResponse.body as RegisterResponse;
      expect(recreated.id).not.toBe(registered.id);
      expect(recreated.login).toBe('reusable_login');
      expect(recreated.email).toBe('reusable@example.test');
    });
  });

  describe('POST /auth/login', () => {
    it('returns a new token pair for valid credentials', async () => {
      const { payload, body: registered } = await registerUser(app);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          login: payload.login,
          password: payload.password,
        })
        .expect(200);

      const tokens = response.body as TokenPairResponse;
      expect(tokens.access_token).toBeTypeOf('string');
      expect(tokens.refresh_token).toBeTypeOf('string');
      expect(tokens.refresh_token).not.toBe(registered.refresh_token);
    });

    it('returns 401 for wrong password or unknown login', async () => {
      const { payload } = await registerUser(app);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: payload.login, password: 'WrongPassword123!' })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: 'non_existent_user', password: payload.password })
        .expect(401);
    });

    it('returns 400 for invalid login payload', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: '', password: '' })
        .expect(400);
    });
  });

  describe('Protected route access (AuthGuard)', () => {
    it('allows access with a valid access token', async () => {
      const { body: user } = await registerUser(app);

      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(200);

      expect(response.body).toEqual({
        id: user.id,
        login: user.login,
        email: user.email,
        age: user.age,
        description: user.description,
      });
    });

    it('returns 401 when token is missing, malformed, or uses wrong scheme', async () => {
      const { body: user } = await registerUser(app);

      await request(app.getHttpServer()).get('/users/me').expect(401);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Basic ${user.access_token}`)
        .expect(401);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', 'Bearer not-a-valid-jwt')
        .expect(401);
    });

    it('returns 401 for token signed with wrong secret, expired token, or refresh token', async () => {
      const { body: user } = await registerUser(app);
      const wrongSecretToken = await signInvalidSecretAccessToken(app, user.id);
      const expiredToken = await signExpiredAccessToken(app, user.id);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${wrongSecretToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${user.refresh_token}`)
        .expect(401);
    });
  });

  describe('POST /auth/refresh and POST /auth/logout', () => {
    it('rotates refresh token and rejects reuse of the old refresh token', async () => {
      const { body: user } = await registerUser(app);
      const oldRefreshToken = user.refresh_token;

      const refreshResponse = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: oldRefreshToken })
        .expect(200);

      const newTokens = refreshResponse.body as TokenPairResponse;
      expect(newTokens.access_token).toBeTypeOf('string');
      expect(newTokens.refresh_token).toBeTypeOf('string');
      expect(newTokens.refresh_token).not.toBe(oldRefreshToken);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: oldRefreshToken })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: newTokens.refresh_token })
        .expect(200);
    });

    it('allows only one request to succeed on concurrent refresh with the same token', async () => {
      const { body: user } = await registerUser(app);

      const responses = await Promise.all([
        request(app.getHttpServer())
          .post('/auth/refresh')
          .send({ refresh_token: user.refresh_token }),
        request(app.getHttpServer())
          .post('/auth/refresh')
          .send({ refresh_token: user.refresh_token }),
      ]);

      const statuses = responses.map((res) => res.status).sort((a, b) => a - b);
      expect(statuses).toEqual([200, 401]);

      const winner = responses.find((res) => res.status === 200);
      expect(winner).toBeDefined();
      const winningTokens = winner?.body as TokenPairResponse;

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: winningTokens.refresh_token })
        .expect(200);
    });

    it('rejects access token or malformed body on /auth/refresh', async () => {
      const { body: user } = await registerUser(app);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: user.access_token })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: '   ' })
        .expect(400);
    });

    it('revokes refresh token on logout and blocks further refresh', async () => {
      const { body: user } = await registerUser(app);

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(200);

      const savedUser = await dataSource.getRepository(User).findOneByOrFail({
        id: user.id,
      });
      expect(savedUser.refreshTokenHash).toBeNull();

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: user.refresh_token })
        .expect(401);
    });
  });
});
