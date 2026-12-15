import { Injectable, UnauthorizedException } from '@nestjs/common';
import {
  UsersRepository,
  type UserProfile,
} from '../users/users.repository.js';
import { AUTH_MESSAGES } from './auth.constants.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordHasher } from './password-hasher.service.js';
import { TokenService, type TokenPair } from './token.service.js';

export type RegisterResult = UserProfile & TokenPair;

@Injectable()
export class AuthService {
  constructor(
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly usersRepository: UsersRepository,
  ) {}

  async register(dto: RegisterDto): Promise<RegisterResult> {
    const passwordHash = await this.passwordHasher.hash(dto.password);

    return this.usersRepository.createWithRefreshToken(
      {
        login: dto.login,
        email: dto.email,
        age: dto.age,
        description: dto.description,
        passwordHash,
      },
      async (user) => {
        const tokens = await this.tokenService.issuePair(user.id);
        const refreshTokenHash = this.tokenService.hashRefreshToken(
          tokens.refresh_token,
        );

        return {
          refreshTokenHash,
          result: {
            ...user,
            ...tokens,
          },
        };
      },
    );
  }

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.usersRepository.findActiveAuthByLogin(dto.login);

    if (!user) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    const isPasswordValid = await this.passwordHasher.verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    const tokens = await this.tokenService.issuePair(user.id);
    const refreshTokenHash = this.tokenService.hashRefreshToken(
      tokens.refresh_token,
    );

    const saved =
      await this.usersRepository.saveRefreshTokenHashIfPasswordMatches(
        user.id,
        user.passwordHash,
        refreshTokenHash,
      );

    if (!saved) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    return tokens;
  }

  async logout(userId: number): Promise<void> {
    await this.usersRepository.revokeRefreshToken(userId);
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    const userId = Number(payload.sub);

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new UnauthorizedException(
        AUTH_MESSAGES.INVALID_OR_REVOKED_REFRESH_TOKEN,
      );
    }

    const user = await this.usersRepository.findActiveAuthById(userId);
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);

    if (
      !user ||
      !user.refreshTokenHash ||
      user.refreshTokenHash !== tokenHash
    ) {
      throw new UnauthorizedException(
        AUTH_MESSAGES.INVALID_OR_REVOKED_REFRESH_TOKEN,
      );
    }

    const tokens = await this.tokenService.issuePair(user.id);
    const newRefreshTokenHash = this.tokenService.hashRefreshToken(
      tokens.refresh_token,
    );

    const rotated = await this.usersRepository.rotateRefreshTokenHash(
      user.id,
      tokenHash,
      newRefreshTokenHash,
    );

    if (!rotated) {
      throw new UnauthorizedException(
        AUTH_MESSAGES.INVALID_OR_REVOKED_REFRESH_TOKEN,
      );
    }

    return tokens;
  }
}
