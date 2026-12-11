import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthGuard } from './guards/auth.guard.js';

@Module({
  imports: [JwtModule.register({})],
  providers: [AuthGuard],
  exports: [AuthGuard, JwtModule],
})
export class AuthGuardModule {}
