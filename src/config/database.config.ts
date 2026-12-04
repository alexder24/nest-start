import { registerAs } from '@nestjs/config';
import { databaseEnvSchema } from './env.schema.js';

export function readDatabaseConfig() {
  const env = databaseEnvSchema.parse(process.env);

  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    name: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    statementTimeoutMs: env.DB_STATEMENT_TIMEOUT_MS,
  };
}

export default registerAs('database', readDatabaseConfig);
