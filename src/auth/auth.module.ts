import { Module } from '@nestjs/common';
import { UsersRepositoryModule } from '../users/users-repository.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuardModule } from './auth-guard.module.js';
import { AuthService } from './auth.service.js';
import { PasswordHasherModule } from './password-hasher.module.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [UsersRepositoryModule, AuthGuardModule, PasswordHasherModule],
  controllers: [AuthController],
  providers: [AuthService, TokenService],
})
export class AuthModule {}
