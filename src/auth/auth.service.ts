import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersRepository } from '../users/users.repository.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordHasher } from './password-hasher.service.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly usersRepository: UsersRepository,
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await this.passwordHasher.hash(dto.password);

    return this.usersRepository.createWithRefreshToken(
      {
        login: dto.login,
        email: dto.email,
        age: dto.age,
        bio: dto.bio,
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

  async login(dto: LoginDto) {
    const user = await this.usersRepository.findActiveAuthByLogin(dto.login);

    if (!user) {
      throw new UnauthorizedException('Неверный логин или пароль');
    }

    const isPasswordValid = await this.passwordHasher.verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Неверный логин или пароль');
    }

    const tokens = await this.tokenService.issuePair(user.id);
    const refreshTokenHash = this.tokenService.hashRefreshToken(
      tokens.refresh_token,
    );

    await this.usersRepository.updateRefreshTokenHash(user.id, refreshTokenHash);

    return tokens;
  }

  async logout(userId: number): Promise<void> {
    await this.usersRepository.updateRefreshTokenHash(userId, null);
  }

  async refresh(refreshToken: string) {
    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    const userId = Number(payload.sub);

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new UnauthorizedException('Токен отозван или недействителен');
    }

    const user = await this.usersRepository.findActiveAuthById(userId);
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);

    if (!user || !user.refreshTokenHash || user.refreshTokenHash !== tokenHash) {
      throw new UnauthorizedException('Токен отозван или недействителен');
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
      throw new UnauthorizedException('Токен отозван или недействителен');
    }

    return tokens;
  }
}
