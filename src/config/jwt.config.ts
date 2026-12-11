import { registerAs } from '@nestjs/config';
import { jwtEnvSchema } from './env.schema.js';

export default registerAs('jwt', () => {
  const env = jwtEnvSchema.parse(process.env);

  return {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
    refreshTtlSeconds: env.JWT_REFRESH_TTL_SECONDS,
  };
});
