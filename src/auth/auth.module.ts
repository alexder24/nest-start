import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuardModule } from './auth-guard.module.js';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from './password-hasher.service.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [UsersModule, AuthGuardModule],
  controllers: [AuthController],
  providers: [AuthService, PasswordHasher, TokenService],
})
export class AuthModule {}
