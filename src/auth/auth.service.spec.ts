import { UnauthorizedException } from '@nestjs/common';
import { vi } from 'vitest';
import type { UsersRepository } from '../users/users.repository.js';
import { AuthService } from './auth.service.js';
import type { PasswordHasher } from './password-hasher.service.js';
import type { TokenService } from './token.service.js';

describe('AuthService', () => {
  let authService: AuthService;
  let passwordHasher: {
    hash: ReturnType<typeof vi.fn<PasswordHasher['hash']>>;
    verify: ReturnType<typeof vi.fn<PasswordHasher['verify']>>;
  };
  let tokenService: {
    issuePair: ReturnType<typeof vi.fn<TokenService['issuePair']>>;
    hashRefreshToken: ReturnType<
      typeof vi.fn<TokenService['hashRefreshToken']>
    >;
    verifyRefreshToken: ReturnType<
      typeof vi.fn<TokenService['verifyRefreshToken']>
    >;
  };
  let usersRepository: {
    createWithRefreshToken: ReturnType<
      typeof vi.fn<UsersRepository['createWithRefreshToken']>
    >;
    findActiveAuthByLogin: ReturnType<
      typeof vi.fn<UsersRepository['findActiveAuthByLogin']>
    >;
    findActiveAuthById: ReturnType<
      typeof vi.fn<UsersRepository['findActiveAuthById']>
    >;
    saveRefreshTokenHashIfPasswordMatches: ReturnType<
      typeof vi.fn<UsersRepository['saveRefreshTokenHashIfPasswordMatches']>
    >;
    revokeRefreshToken: ReturnType<
      typeof vi.fn<UsersRepository['revokeRefreshToken']>
    >;
    rotateRefreshTokenHash: ReturnType<
      typeof vi.fn<UsersRepository['rotateRefreshTokenHash']>
    >;
  };

  beforeEach(() => {
    passwordHasher = {
      hash: vi.fn<PasswordHasher['hash']>(),
      verify: vi.fn<PasswordHasher['verify']>(),
    };

    tokenService = {
      issuePair: vi.fn<TokenService['issuePair']>(),
      hashRefreshToken: vi.fn<TokenService['hashRefreshToken']>(),
      verifyRefreshToken: vi.fn<TokenService['verifyRefreshToken']>(),
    };

    usersRepository = {
      createWithRefreshToken:
        vi.fn<UsersRepository['createWithRefreshToken']>(),
      findActiveAuthByLogin: vi.fn<UsersRepository['findActiveAuthByLogin']>(),
      findActiveAuthById: vi.fn<UsersRepository['findActiveAuthById']>(),
      saveRefreshTokenHashIfPasswordMatches:
        vi.fn<UsersRepository['saveRefreshTokenHashIfPasswordMatches']>(),
      revokeRefreshToken: vi.fn<UsersRepository['revokeRefreshToken']>(),
      rotateRefreshTokenHash:
        vi.fn<UsersRepository['rotateRefreshTokenHash']>(),
    };

    authService = new AuthService(
      passwordHasher as unknown as PasswordHasher,
      tokenService as unknown as TokenService,
      usersRepository as unknown as UsersRepository,
    );
  });

  describe('register', () => {
    it('hashes password and creates user with initial refresh token session', async () => {
      passwordHasher.hash.mockResolvedValue('hashed-password');
      tokenService.issuePair.mockResolvedValue({
        access_token: 'access-1',
        refresh_token: 'refresh-1',
      });
      tokenService.hashRefreshToken.mockReturnValue('refresh-hash-1');
      usersRepository.createWithRefreshToken.mockImplementation(
        async (data, createSession) => {
          const { result } = await createSession({
            id: 42,
            login: data.login,
            email: data.email,
            age: data.age,
            description: data.description,
          });
          return result;
        },
      );

      const response = await authService.register({
        login: 'alice',
        email: 'alice@example.test',
        password: 'Password123!',
        age: 25,
        description: 'Hello',
      });

      expect(passwordHasher.hash).toHaveBeenCalledWith('Password123!');
      expect(usersRepository.createWithRefreshToken).toHaveBeenCalledWith(
        {
          login: 'alice',
          email: 'alice@example.test',
          age: 25,
          description: 'Hello',
          passwordHash: 'hashed-password',
        },
        expect.any(Function),
      );
      expect(tokenService.issuePair).toHaveBeenCalledWith(42);
      expect(tokenService.hashRefreshToken).toHaveBeenCalledWith('refresh-1');
      expect(response).toEqual({
        id: 42,
        login: 'alice',
        email: 'alice@example.test',
        age: 25,
        description: 'Hello',
        access_token: 'access-1',
        refresh_token: 'refresh-1',
      });
    });
  });

  describe('login', () => {
    it('issues token pair and stores refresh hash for valid credentials', async () => {
      usersRepository.findActiveAuthByLogin.mockResolvedValue({
        id: 7,
        passwordHash: 'stored-hash',
      });
      passwordHasher.verify.mockResolvedValue(true);
      tokenService.issuePair.mockResolvedValue({
        access_token: 'access-7',
        refresh_token: 'refresh-7',
      });
      tokenService.hashRefreshToken.mockReturnValue('refresh-hash-7');
      usersRepository.saveRefreshTokenHashIfPasswordMatches.mockResolvedValue(
        true,
      );

      const result = await authService.login({
        login: 'alice',
        password: 'Password123!',
      });

      expect(result).toEqual({
        access_token: 'access-7',
        refresh_token: 'refresh-7',
      });
      expect(
        usersRepository.saveRefreshTokenHashIfPasswordMatches,
      ).toHaveBeenCalledWith(7, 'stored-hash', 'refresh-hash-7');
    });

    it('throws identical UnauthorizedException for unknown user and wrong password', async () => {
      usersRepository.findActiveAuthByLogin.mockResolvedValueOnce(null);

      await expect(
        authService.login({ login: 'missing', password: 'Password123!' }),
      ).rejects.toThrow(new UnauthorizedException('Неверный логин или пароль'));

      usersRepository.findActiveAuthByLogin.mockResolvedValueOnce({
        id: 7,
        passwordHash: 'stored-hash',
      });
      passwordHasher.verify.mockResolvedValueOnce(false);

      await expect(
        authService.login({ login: 'alice', password: 'WrongPassword' }),
      ).rejects.toThrow(new UnauthorizedException('Неверный логин или пароль'));

      expect(tokenService.issuePair).not.toHaveBeenCalled();
    });

    it('rejects login when password changed before refresh token is saved', async () => {
      usersRepository.findActiveAuthByLogin.mockResolvedValue({
        id: 7,
        passwordHash: 'old-hash',
      });
      passwordHasher.verify.mockResolvedValue(true);
      tokenService.issuePair.mockResolvedValue({
        access_token: 'access-7',
        refresh_token: 'refresh-7',
      });
      tokenService.hashRefreshToken.mockReturnValue('refresh-hash-7');
      usersRepository.saveRefreshTokenHashIfPasswordMatches.mockResolvedValue(
        false,
      );

      await expect(
        authService.login({ login: 'alice', password: 'Password123!' }),
      ).rejects.toThrow(new UnauthorizedException('Неверный логин или пароль'));
    });
  });

  describe('logout', () => {
    it('clears refresh token hash in repository', async () => {
      usersRepository.revokeRefreshToken.mockResolvedValue();

      await authService.logout(15);

      expect(usersRepository.revokeRefreshToken).toHaveBeenCalledWith(15);
    });
  });

  describe('refresh', () => {
    it('rotates refresh token atomically when token is valid and matches stored hash', async () => {
      tokenService.verifyRefreshToken.mockResolvedValue({ sub: '11' });
      usersRepository.findActiveAuthById.mockResolvedValue({
        id: 11,
        refreshTokenHash: 'old-hash',
      });
      tokenService.hashRefreshToken
        .mockReturnValueOnce('old-hash')
        .mockReturnValueOnce('new-hash');
      tokenService.issuePair.mockResolvedValue({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
      });
      usersRepository.rotateRefreshTokenHash.mockResolvedValue(true);

      const result = await authService.refresh('old-refresh');

      expect(result).toEqual({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
      });
      expect(usersRepository.rotateRefreshTokenHash).toHaveBeenCalledWith(
        11,
        'old-hash',
        'new-hash',
      );
    });

    it('rejects non-integer token subject without querying repository', async () => {
      tokenService.verifyRefreshToken.mockResolvedValue({ sub: 'not-a-number' });

      await expect(authService.refresh('bad-sub-token')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(usersRepository.findActiveAuthById).not.toHaveBeenCalled();
    });

    it('rejects when user is missing, token revoked, or hash mismatches', async () => {
      tokenService.verifyRefreshToken.mockResolvedValue({ sub: '11' });
      tokenService.hashRefreshToken.mockReturnValue('presented-hash');

      usersRepository.findActiveAuthById.mockResolvedValueOnce(null);
      await expect(authService.refresh('token')).rejects.toThrow(
        UnauthorizedException,
      );

      usersRepository.findActiveAuthById.mockResolvedValueOnce({
        id: 11,
        refreshTokenHash: null,
      });
      await expect(authService.refresh('token')).rejects.toThrow(
        UnauthorizedException,
      );

      usersRepository.findActiveAuthById.mockResolvedValueOnce({
        id: 11,
        refreshTokenHash: 'different-hash',
      });
      await expect(authService.refresh('token')).rejects.toThrow(
        UnauthorizedException,
      );

      expect(tokenService.issuePair).not.toHaveBeenCalled();
    });

    it('rejects concurrent refresh when atomic rotation fails', async () => {
      tokenService.verifyRefreshToken.mockResolvedValue({ sub: '11' });
      usersRepository.findActiveAuthById.mockResolvedValue({
        id: 11,
        refreshTokenHash: 'old-hash',
      });
      tokenService.hashRefreshToken
        .mockReturnValueOnce('old-hash')
        .mockReturnValueOnce('new-hash');
      tokenService.issuePair.mockResolvedValue({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
      });
      usersRepository.rotateRefreshTokenHash.mockResolvedValue(false);

      await expect(authService.refresh('old-refresh')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
