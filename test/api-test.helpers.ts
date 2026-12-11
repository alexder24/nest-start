import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import jwtConfig from '../src/config/jwt.config.js';

export interface RegisterPayload {
  login: string;
  email: string;
  password: string;
  age: number;
  description: string;
}

export interface UserProfileResponse {
  id: number;
  login: string;
  email: string;
  age: number;
  description: string;
}

export interface TokenPairResponse {
  access_token: string;
  refresh_token: string;
}

export type RegisterResponse = UserProfileResponse & TokenPairResponse;

export type UserListItemResponse = Omit<UserProfileResponse, 'email'>;

export interface UsersListResponse {
  items: UserListItemResponse[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string[];
}

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  return app;
}

export async function clearUsersTable(
  app: INestApplication<App>,
): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.query('TRUNCATE TABLE "users" RESTART IDENTITY CASCADE');
}

export function buildRegisterPayload(
  overrides: Partial<RegisterPayload> = {},
): RegisterPayload {
  const suffix = randomUUID().slice(0, 8);

  return {
    login: `user_${suffix}`,
    email: `user_${suffix}@example.test`,
    password: 'Password123!',
    age: 25,
    description: 'Test description',
    ...overrides,
  };
}

export async function registerUser(
  app: INestApplication<App>,
  overrides: Partial<RegisterPayload> = {},
): Promise<{ payload: RegisterPayload; body: RegisterResponse }> {
  const payload = buildRegisterPayload(overrides);
  const response = await request(app.getHttpServer())
    .post('/auth/register')
    .send(payload)
    .expect(201);

  return {
    payload,
    body: response.body as RegisterResponse,
  };
}

export async function signExpiredAccessToken(
  app: INestApplication<App>,
  userId: number,
): Promise<string> {
  const jwtService = app.get(JwtService);
  const config = app.get<ConfigType<typeof jwtConfig>>(jwtConfig.KEY);

  return jwtService.signAsync(
    { sub: String(userId), tokenType: 'access' },
    {
      algorithm: 'HS256',
      secret: config.accessSecret,
      expiresIn: -10,
    },
  );
}

export async function signInvalidSecretAccessToken(
  app: INestApplication<App>,
  userId: number,
): Promise<string> {
  const jwtService = app.get(JwtService);
  const config = app.get<ConfigType<typeof jwtConfig>>(jwtConfig.KEY);

  return jwtService.signAsync(
    { sub: String(userId), tokenType: 'access' },
    {
      algorithm: 'HS256',
      secret: `${config.accessSecret}_wrong`,
      expiresIn: 60,
    },
  );
}
