import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { UsersRepositoryModule } from '../users/users-repository.module.js';
import { AuthGuard } from './guards/auth.guard.js';

@Module({
  imports: [JwtModule.register({}), UsersRepositoryModule],
  providers: [AuthGuard],
  exports: [AuthGuard, JwtModule],
})
export class AuthGuardModule {}
