import { Module } from '@nestjs/common';
import { AuthGuardModule } from '../auth/auth-guard.module.js';
import { PasswordHasherModule } from '../auth/password-hasher.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepositoryModule } from './users-repository.module.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [UsersRepositoryModule, AuthGuardModule, PasswordHasherModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
