import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import jwtConfig from '../config/jwt.config.js';
import {
  AUTH_MESSAGES,
  JWT_SIGN_ALGORITHM,
  TOKEN_TYPES,
} from './auth.constants.js';

export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
  ) {}

  async issuePair(userId: number): Promise<TokenPair> {
    const sub = String(userId);

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub, tokenType: TOKEN_TYPES.ACCESS },
        {
          algorithm: JWT_SIGN_ALGORITHM,
          secret: this.config.accessSecret,
          expiresIn: this.config.accessTtlSeconds,
        },
      ),
      this.jwtService.signAsync(
        { sub, tokenType: TOKEN_TYPES.REFRESH, jti: randomUUID() },
        {
          algorithm: JWT_SIGN_ALGORITHM,
          secret: this.config.refreshSecret,
          expiresIn: this.config.refreshTtlSeconds,
        },
      ),
    ]);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async verifyRefreshToken(token: string): Promise<{ sub: string }> {
    let payload: { sub: string; tokenType: string };
    try {
      payload = await this.jwtService.verifyAsync<{
        sub: string;
        tokenType: string;
      }>(token, {
        algorithms: [JWT_SIGN_ALGORITHM],
        secret: this.config.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException(
        AUTH_MESSAGES.INVALID_OR_EXPIRED_REFRESH_TOKEN,
      );
    }

    if (payload.tokenType !== TOKEN_TYPES.REFRESH) {
      throw new UnauthorizedException(
        AUTH_MESSAGES.INVALID_OR_EXPIRED_REFRESH_TOKEN,
      );
    }

    return { sub: payload.sub };
  }
}
