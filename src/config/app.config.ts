import { registerAs } from '@nestjs/config';
import { appEnvSchema } from './env.schema.js';

export default registerAs('app', () => {
  const env = appEnvSchema.parse(process.env);

  return {
    port: env.PORT,
  };
});
