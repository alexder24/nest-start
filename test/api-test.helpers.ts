import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigService, type ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import {
  JWT_SIGN_ALGORITHM,
  TOKEN_TYPES,
} from '../src/auth/auth.constants.js';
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

const TEST_DB_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;

function assertTestDatabaseConfig(app: INestApplication<App>): DataSource {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(
      `Refusing to run e2e database cleanup outside test environment (NODE_ENV=${String(process.env.NODE_ENV)})`,
    );
  }

  const configService = app.get(ConfigService);
  const configuredDbName = configService.getOrThrow<string>('database.name');

  if (!TEST_DB_NAME_PATTERN.test(configuredDbName)) {
    throw new Error(
      `Refusing to TRUNCATE non-test database "${configuredDbName}". Expected a test database name containing "test" (e.g. from .env.test).`,
    );
  }

  const dataSource = app.get(DataSource);
  const actualDbName =
    dataSource.options.type === 'postgres' &&
    typeof dataSource.options.database === 'string'
      ? dataSource.options.database
      : undefined;

  if (!actualDbName || actualDbName !== configuredDbName) {
    throw new Error(
      `DataSource database mismatch: expected "${configuredDbName}", got "${String(actualDbName)}".`,
    );
  }

  return dataSource;
}

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  assertTestDatabaseConfig(app);
  return app;
}

export async function clearUsersTable(
  app: INestApplication<App>,
): Promise<void> {
  const dataSource = assertTestDatabaseConfig(app);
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
    { sub: String(userId), tokenType: TOKEN_TYPES.ACCESS },
    {
      algorithm: JWT_SIGN_ALGORITHM,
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
    { sub: String(userId), tokenType: TOKEN_TYPES.ACCESS },
    {
      algorithm: JWT_SIGN_ALGORITHM,
      secret: `${config.accessSecret}_wrong`,
      expiresIn: 60,
    },
  );
}
