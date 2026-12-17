import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import jwtConfig from '../../config/jwt.config.js';
import { UsersRepository } from '../../users/users.repository.js';
import {
  AUTH_MESSAGES,
  JWT_SIGN_ALGORITHM,
  TOKEN_TYPES,
} from '../auth.constants.js';

interface JwtPayload {
  sub: string;
  tokenType: string;
}

interface AuthenticatedRequest extends Request {
  user?: { id: number };
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
    private readonly usersRepository: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException(AUTH_MESSAGES.TOKEN_NOT_PROVIDED);
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: [JWT_SIGN_ALGORITHM],
        secret: this.config.accessSecret,
      });
    } catch {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_OR_EXPIRED_TOKEN);
    }

    const userId = Number(payload.sub);
    if (
      payload.tokenType !== TOKEN_TYPES.ACCESS ||
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_OR_EXPIRED_TOKEN);
    }

    const isActive = await this.usersRepository.existsActiveById(userId);
    if (!isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_OR_EXPIRED_TOKEN);
    }

    request.user = { id: userId };

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
