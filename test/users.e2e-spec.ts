import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { User } from '../src/users/user.entity.js';
import {
  type UserProfileResponse,
  type UsersListResponse,
  clearUsersTable,
  createTestApp,
  registerUser,
} from './api-test.helpers.js';

describe('Users API (e2e)', () => {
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

  describe('GET /users/me', () => {
    it('returns the profile of the authenticated user only', async () => {
      const { body: firstUser } = await registerUser(app, { login: 'alice' });
      const { body: secondUser } = await registerUser(app, { login: 'bob' });

      const firstRes = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${firstUser.access_token}`)
        .expect(200);

      expect(firstRes.body).toEqual({
        id: firstUser.id,
        login: 'alice',
        email: firstUser.email,
        age: firstUser.age,
        description: firstUser.description,
      });

      const secondRes = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${secondUser.access_token}`)
        .expect(200);

      expect(secondRes.body).toEqual({
        id: secondUser.id,
        login: 'bob',
        email: secondUser.email,
        age: secondUser.age,
        description: secondUser.description,
      });
    });
  });

  describe('GET /users', () => {
    it('requires authentication', async () => {
      await request(app.getHttpServer()).get('/users').expect(401);
    });

    it('returns paginated list sorted by id without secret fields', async () => {
      const { body: u1 } = await registerUser(app, { login: 'user_alpha' });
      const { body: u2 } = await registerUser(app, { login: 'user_beta' });
      const { body: u3 } = await registerUser(app, { login: 'user_gamma' });

      const page1Res = await request(app.getHttpServer())
        .get('/users?page=1&limit=2')
        .set('Authorization', `Bearer ${u1.access_token}`)
        .expect(200);

      const page1 = page1Res.body as UsersListResponse;
      expect(page1.meta).toEqual({
        total: 3,
        page: 1,
        limit: 2,
        totalPages: 2,
      });
      expect(page1.items.map((item) => item.id)).toEqual([u1.id, u2.id]);
      for (const item of page1.items) {
        expect(item).not.toHaveProperty('email');
        expect(item).not.toHaveProperty('password');
        expect(item).not.toHaveProperty('passwordHash');
        expect(item).not.toHaveProperty('refreshTokenHash');
      }

      const page2Res = await request(app.getHttpServer())
        .get('/users?page=2&limit=2')
        .set('Authorization', `Bearer ${u1.access_token}`)
        .expect(200);

      const page2 = page2Res.body as UsersListResponse;
      expect(page2.meta).toEqual({
        total: 3,
        page: 2,
        limit: 2,
        totalPages: 2,
      });
      expect(page2.items.map((item) => item.id)).toEqual([u3.id]);
    });

    it('filters users by login case-insensitively', async () => {
      const { body: authUser } = await registerUser(app, {
        login: 'alex_dev',
      });
      await registerUser(app, { login: 'Alex_Admin' });
      await registerUser(app, { login: 'maria' });

      const matchRes = await request(app.getHttpServer())
        .get('/users?search=ALEX')
        .set('Authorization', `Bearer ${authUser.access_token}`)
        .expect(200);

      const matched = matchRes.body as UsersListResponse;
      expect(matched.meta.total).toBe(2);
      expect(matched.items.map((item) => item.login)).toEqual([
        'alex_dev',
        'Alex_Admin',
      ]);

      const emptyRes = await request(app.getHttpServer())
        .get('/users?search=nonexistent_login')
        .set('Authorization', `Bearer ${authUser.access_token}`)
        .expect(200);

      const empty = emptyRes.body as UsersListResponse;
      expect(empty.items).toEqual([]);
      expect(empty.meta.total).toBe(0);
    });

    it('escapes LIKE wildcards % and _ in search query', async () => {
      const { body: authUser } = await registerUser(app, {
        login: 'dev_100%',
      });
      await registerUser(app, { login: 'devX100' });

      const percentRes = await request(app.getHttpServer())
        .get('/users?search=%25')
        .set('Authorization', `Bearer ${authUser.access_token}`)
        .expect(200);

      expect((percentRes.body as UsersListResponse).items.map((i) => i.login)).toEqual([
        'dev_100%',
      ]);

      const underscoreRes = await request(app.getHttpServer())
        .get('/users?search=dev_')
        .set('Authorization', `Bearer ${authUser.access_token}`)
        .expect(200);

      expect((underscoreRes.body as UsersListResponse).items.map((i) => i.login)).toEqual([
        'dev_100%',
      ]);
    });

    it('returns 400 for invalid pagination or unknown query parameters', async () => {
      const { body: user } = await registerUser(app);

      await request(app.getHttpServer())
        .get('/users?page=0')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/users?page=10001')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/users?limit=101')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/users?page=abc')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/users?unknown=1')
        .set('Authorization', `Bearer ${user.access_token}`)
        .expect(400);
    });
  });

  describe('PATCH /users/me', () => {
    it('updates only the authenticated user profile', async () => {
      const { body: firstUser } = await registerUser(app, {
        age: 20,
        description: 'Old description',
      });
      const { body: secondUser } = await registerUser(app, {
        age: 30,
        description: 'Second description',
      });

      const response = await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${firstUser.access_token}`)
        .send({ age: 26, description: 'Updated description' })
        .expect(200);

      const updated = response.body as UserProfileResponse;
      expect(updated).toEqual({
        id: firstUser.id,
        login: firstUser.login,
        email: firstUser.email,
        age: 26,
        description: 'Updated description',
      });

      const secondProfileRes = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${secondUser.access_token}`)
        .expect(200);

      expect(secondProfileRes.body).toEqual({
        id: secondUser.id,
        login: secondUser.login,
        email: secondUser.email,
        age: 30,
        description: 'Second description',
      });
    });

    it('returns 400 for empty body, null fields, invalid values, or extra fields', async () => {
      const { body: user } = await registerUser(app);

      const nonObjectRes = await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send([])
        .expect(400);

      expect((nonObjectRes.body as { message: string[] }).message).toContain(
        'Ожидался JSON-объект',
      );

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({})
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({ description: null })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({ email: 'bad-email' })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({ login: 'a'.repeat(65) })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({ email: `${'a'.repeat(245)}@example.test` })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({ age: 22, extra: 'not-allowed' })
        .expect(400);
    });

    it('returns 409 when updating login or email to an already taken value', async () => {
      const { body: firstUser } = await registerUser(app);
      const { body: secondUser } = await registerUser(app);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${firstUser.access_token}`)
        .send({ login: secondUser.login })
        .expect(409);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${firstUser.access_token}`)
        .send({ email: secondUser.email })
        .expect(409);
    });
  });

  describe('PATCH /users/me/password', () => {
    it('changes password, revokes refresh token, and validates current/new passwords', async () => {
      const { payload, body: user } = await registerUser(app);

      await request(app.getHttpServer())
        .patch('/users/me/password')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!',
        })
        .expect(401);

      await request(app.getHttpServer())
        .patch('/users/me/password')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({
          currentPassword: payload.password,
          newPassword: payload.password,
        })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me/password')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({
          currentPassword: payload.password,
          newPassword: '        ',
        })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/users/me/password')
        .set('Authorization', `Bearer ${user.access_token}`)
        .send({
          currentPassword: payload.password,
          newPassword: 'NewPassword123!',
        })
        .expect(204);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: user.refresh_token })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: payload.login, password: payload.password })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: payload.login, password: 'NewPassword123!' })
        .expect(200);
    });
  });

  describe('DELETE /users/me (soft delete)', () => {
    it('soft deletes own profile, preserves other users, and blocks further use', async () => {
      const { payload: targetPayload, body: targetUser } = await registerUser(
        app,
        { login: 'to_delete' },
      );
      const { body: activeUser } = await registerUser(app, {
        login: 'still_active',
      });

      await request(app.getHttpServer())
        .delete('/users/me')
        .set('Authorization', `Bearer ${targetUser.access_token}`)
        .expect(204);

      const deletedInDb = await dataSource.getRepository(User).findOne({
        where: { id: targetUser.id },
        withDeleted: true,
      });

      expect(deletedInDb).not.toBeNull();
      expect(deletedInDb?.deletedAt).toBeInstanceOf(Date);
      expect(deletedInDb?.refreshTokenHash).toBeNull();

      const listRes = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${activeUser.access_token}`)
        .expect(200);

      const list = listRes.body as UsersListResponse;
      expect(list.meta.total).toBe(1);
      expect(list.items.map((item) => item.id)).toEqual([activeUser.id]);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          login: targetPayload.login,
          password: targetPayload.password,
        })
        .expect(401);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: targetUser.refresh_token })
        .expect(401);

      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${targetUser.access_token}`)
        .expect(401);

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${targetUser.access_token}`)
        .expect(401);

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${targetUser.access_token}`)
        .send({ description: 'After delete' })
        .expect(401);

      await request(app.getHttpServer())
        .delete('/users/me')
        .set('Authorization', `Bearer ${targetUser.access_token}`)
        .expect(401);
    });
  });
});
