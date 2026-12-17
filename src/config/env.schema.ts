import { z } from 'zod';

export const appEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
});

export const databaseEnvSchema = z.object({
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive(),
});

const jwtBaseEnvSchema = z.object({
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive(),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive(),
});

function hasDistinctJwtSecrets(env: {
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
}): boolean {
  return env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET;
}

const jwtSecretsRefineOptions = {
  message: 'JWT access and refresh secrets must be different',
  path: ['JWT_REFRESH_SECRET'],
};

export const jwtEnvSchema = jwtBaseEnvSchema.refine(
  hasDistinctJwtSecrets,
  jwtSecretsRefineOptions,
);

export const envSchema = appEnvSchema
  .extend(databaseEnvSchema.shape)
  .extend(jwtBaseEnvSchema.shape)
  .refine(hasDistinctJwtSecrets, jwtSecretsRefineOptions);
