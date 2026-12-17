import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import type { UsersRepository } from '../../users/users.repository.js';
import { TOKEN_TYPES } from '../auth.constants.js';
import { AuthGuard } from './auth.guard.js';

function createHttpContext(headers: Record<string, string>): {
  context: ExecutionContext;
  request: { headers: Record<string, string>; user?: { id: number } };
} {
  const request: { headers: Record<string, string>; user?: { id: number } } = {
    headers,
  };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('AuthGuard', () => {
  const config = {
    accessSecret: 'access-secret-with-at-least-32-chars!!',
    refreshSecret: 'refresh-secret-with-at-least-32-chars!',
    accessTtlSeconds: 900,
    refreshTtlSeconds: 2592000,
  };

  let jwtService: JwtService;
  let usersRepository: {
    existsActiveById: ReturnType<
      typeof vi.fn<UsersRepository['existsActiveById']>
    >;
  };
  let guard: AuthGuard;

  beforeEach(() => {
    jwtService = new JwtService();
    usersRepository = {
      existsActiveById: vi
        .fn<UsersRepository['existsActiveById']>()
        .mockResolvedValue(true),
    };
    guard = new AuthGuard(
      jwtService,
      config,
      usersRepository as unknown as UsersRepository,
    );
  });

  it('attaches user id for a valid access token', async () => {
    const token = await jwtService.signAsync(
      { sub: '12', tokenType: TOKEN_TYPES.ACCESS },
      { secret: config.accessSecret, expiresIn: 60 },
    );
    const { context, request } = createHttpContext({
      authorization: `Bearer ${token}`,
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(usersRepository.existsActiveById).toHaveBeenCalledWith(12);
    expect(request.user).toEqual({ id: 12 });
  });

  it('rejects valid access token when user is missing or soft-deleted', async () => {
    usersRepository.existsActiveById.mockResolvedValueOnce(false);
    const token = await jwtService.signAsync(
      { sub: '12', tokenType: TOKEN_TYPES.ACCESS },
      { secret: config.accessSecret, expiresIn: 60 },
    );
    const { context, request } = createHttpContext({
      authorization: `Bearer ${token}`,
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(usersRepository.existsActiveById).toHaveBeenCalledWith(12);
    expect(request.user).toBeUndefined();
  });

  it('rejects missing header, wrong tokenType, and non-integer sub', async () => {
    const missingCtx = createHttpContext({});
    await expect(guard.canActivate(missingCtx.context)).rejects.toThrow(
      UnauthorizedException,
    );

    const refreshTypeToken = await jwtService.signAsync(
      { sub: '12', tokenType: TOKEN_TYPES.REFRESH },
      { secret: config.accessSecret, expiresIn: 60 },
    );
    const wrongTypeCtx = createHttpContext({
      authorization: `Bearer ${refreshTypeToken}`,
    });
    await expect(guard.canActivate(wrongTypeCtx.context)).rejects.toThrow(
      UnauthorizedException,
    );

    const badSubToken = await jwtService.signAsync(
      { sub: 'abc', tokenType: TOKEN_TYPES.ACCESS },
      { secret: config.accessSecret, expiresIn: 60 },
    );
    const badSubCtx = createHttpContext({
      authorization: `Bearer ${badSubToken}`,
    });
    await expect(guard.canActivate(badSubCtx.context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(usersRepository.existsActiveById).not.toHaveBeenCalled();
  });
});
