import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TOKEN_TYPES } from './auth.constants.js';
import { TokenService } from './token.service.js';

describe('TokenService', () => {
  const config = {
    accessSecret: 'access-secret-with-at-least-32-chars!!',
    refreshSecret: 'refresh-secret-with-at-least-32-chars!',
    accessTtlSeconds: 900,
    refreshTtlSeconds: 2592000,
  };

  let jwtService: JwtService;
  let tokenService: TokenService;

  beforeEach(() => {
    jwtService = new JwtService();
    tokenService = new TokenService(jwtService, config);
  });

  it('issues distinct access and refresh tokens with expected payloads', async () => {
    const pair = await tokenService.issuePair(42);

    const accessPayload = await jwtService.verifyAsync<{
      sub: string;
      tokenType: string;
    }>(pair.access_token, { secret: config.accessSecret });
    const refreshPayload = await jwtService.verifyAsync<{
      sub: string;
      tokenType: string;
      jti: string;
    }>(pair.refresh_token, { secret: config.refreshSecret });

    expect(accessPayload.sub).toBe('42');
    expect(accessPayload.tokenType).toBe(TOKEN_TYPES.ACCESS);
    expect(refreshPayload.sub).toBe('42');
    expect(refreshPayload.tokenType).toBe(TOKEN_TYPES.REFRESH);
    expect(refreshPayload.jti).toBeTypeOf('string');
  });

  it('hashes refresh tokens deterministically as sha256 hex', () => {
    const first = tokenService.hashRefreshToken('token-a');
    const second = tokenService.hashRefreshToken('token-a');
    const different = tokenService.hashRefreshToken('token-b');

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(second);
    expect(first).not.toBe(different);
  });

  it('verifies valid refresh token and rejects access token or wrong tokenType', async () => {
    const pair = await tokenService.issuePair(5);

    await expect(
      tokenService.verifyRefreshToken(pair.refresh_token),
    ).resolves.toEqual({ sub: '5' });

    await expect(
      tokenService.verifyRefreshToken(pair.access_token),
    ).rejects.toThrow(UnauthorizedException);

    const wrongTypeWithRefreshSecret = await jwtService.signAsync(
      { sub: '5', tokenType: TOKEN_TYPES.ACCESS },
      { secret: config.refreshSecret, expiresIn: 60 },
    );

    await expect(
      tokenService.verifyRefreshToken(wrongTypeWithRefreshSecret),
    ).rejects.toThrow(UnauthorizedException);
  });
});
