import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { vi } from 'vitest';
import type { PasswordHasher } from '../auth/password-hasher.service.js';
import type { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let usersService: UsersService;
  let usersRepository: {
    findProfileById: ReturnType<typeof vi.fn<UsersRepository['findProfileById']>>;
    findPaginated: ReturnType<typeof vi.fn<UsersRepository['findPaginated']>>;
    updateProfileById: ReturnType<
      typeof vi.fn<UsersRepository['updateProfileById']>
    >;
    findActivePasswordById: ReturnType<
      typeof vi.fn<UsersRepository['findActivePasswordById']>
    >;
    updatePasswordAndRevoke: ReturnType<
      typeof vi.fn<UsersRepository['updatePasswordAndRevoke']>
    >;
    softDeleteAndRevoke: ReturnType<
      typeof vi.fn<UsersRepository['softDeleteAndRevoke']>
    >;
  };
  let passwordHasher: {
    hash: ReturnType<typeof vi.fn<PasswordHasher['hash']>>;
    verify: ReturnType<typeof vi.fn<PasswordHasher['verify']>>;
  };

  beforeEach(() => {
    usersRepository = {
      findProfileById: vi.fn<UsersRepository['findProfileById']>(),
      findPaginated: vi.fn<UsersRepository['findPaginated']>(),
      updateProfileById: vi.fn<UsersRepository['updateProfileById']>(),
      findActivePasswordById:
        vi.fn<UsersRepository['findActivePasswordById']>(),
      updatePasswordAndRevoke:
        vi.fn<UsersRepository['updatePasswordAndRevoke']>(),
      softDeleteAndRevoke: vi.fn<UsersRepository['softDeleteAndRevoke']>(),
    };

    passwordHasher = {
      hash: vi.fn<PasswordHasher['hash']>(),
      verify: vi.fn<PasswordHasher['verify']>(),
    };

    usersService = new UsersService(
      usersRepository as unknown as UsersRepository,
      passwordHasher as unknown as PasswordHasher,
    );
  });

  describe('getProfile', () => {
    it('returns profile when user exists', async () => {
      const profile = {
        id: 1,
        login: 'alice',
        email: 'alice@example.test',
        age: 25,
        description: 'Description',
      };
      usersRepository.findProfileById.mockResolvedValue(profile);

      await expect(usersService.getProfile(1)).resolves.toEqual(profile);
      expect(usersRepository.findProfileById).toHaveBeenCalledWith(1);
    });

    it('throws NotFoundException when user does not exist', async () => {
      usersRepository.findProfileById.mockResolvedValue(null);

      await expect(usersService.getProfile(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('returns paginated items and calculates totalPages', async () => {
      const items = [
        { id: 1, login: 'alice', age: 25, description: 'Description 1' },
        { id: 2, login: 'alex', age: 30, description: 'Description 2' },
      ];
      usersRepository.findPaginated.mockResolvedValue({ items, total: 5 });

      const result = await usersService.findAll({
        page: 1,
        limit: 2,
        search: 'al',
      });

      expect(usersRepository.findPaginated).toHaveBeenCalledWith({
        page: 1,
        limit: 2,
        search: 'al',
      });
      expect(result).toEqual({
        items,
        meta: {
          total: 5,
          page: 1,
          limit: 2,
          totalPages: 3,
        },
      });
    });

    it('returns totalPages = 0 when there are no matching users', async () => {
      usersRepository.findPaginated.mockResolvedValue({ items: [], total: 0 });

      const result = await usersService.findAll({ page: 1, limit: 10 });

      expect(result.meta.totalPages).toBe(0);
      expect(result.items).toEqual([]);
    });
  });

  describe('updateProfile', () => {
    it('throws BadRequestException when no fields are provided', async () => {
      await expect(usersService.updateProfile(1, {})).rejects.toThrow(
        BadRequestException,
      );
      expect(usersRepository.updateProfileById).not.toHaveBeenCalled();
    });

    it('updates only defined fields and returns updated profile from repository', async () => {
      const updatedProfile = {
        id: 1,
        login: 'alice',
        email: 'alice@example.test',
        age: 26,
        description: 'Updated description',
      };
      usersRepository.updateProfileById.mockResolvedValue(updatedProfile);

      const result = await usersService.updateProfile(1, {
        age: 26,
        description: 'Updated description',
      });

      expect(usersRepository.updateProfileById).toHaveBeenCalledWith(1, {
        age: 26,
        description: 'Updated description',
      });
      expect(usersRepository.findProfileById).not.toHaveBeenCalled();
      expect(result).toEqual(updatedProfile);
    });

    it('throws NotFoundException when target user is missing or deleted', async () => {
      usersRepository.updateProfileById.mockResolvedValue(null);

      await expect(
        usersService.updateProfile(1, { description: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('changePassword', () => {
    it('throws BadRequestException when newPassword equals currentPassword', async () => {
      await expect(
        usersService.changePassword(1, {
          currentPassword: 'Password123!',
          newPassword: 'Password123!',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(usersRepository.findActivePasswordById).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when user is missing', async () => {
      usersRepository.findActivePasswordById.mockResolvedValue(null);

      await expect(
        usersService.changePassword(1, {
          currentPassword: 'Password123!',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws UnauthorizedException when current password does not match', async () => {
      usersRepository.findActivePasswordById.mockResolvedValue({
        id: 1,
        passwordHash: 'stored-hash',
      });
      passwordHasher.verify.mockResolvedValue(false);

      await expect(
        usersService.changePassword(1, {
          currentPassword: 'WrongPassword!',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(usersRepository.updatePasswordAndRevoke).not.toHaveBeenCalled();
    });

    it('hashes new password and revokes refresh token', async () => {
      usersRepository.findActivePasswordById.mockResolvedValue({
        id: 1,
        passwordHash: 'stored-hash',
      });
      passwordHasher.verify.mockResolvedValue(true);
      passwordHasher.hash.mockResolvedValue('new-hash');
      usersRepository.updatePasswordAndRevoke.mockResolvedValue(true);

      await usersService.changePassword(1, {
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      });

      expect(passwordHasher.hash).toHaveBeenCalledWith('NewPassword123!');
      expect(usersRepository.updatePasswordAndRevoke).toHaveBeenCalledWith(
        1,
        'new-hash',
      );
    });
  });

  describe('deleteProfile', () => {
    it('resolves when soft delete succeeds', async () => {
      usersRepository.softDeleteAndRevoke.mockResolvedValue(true);

      await expect(usersService.deleteProfile(1)).resolves.toBeUndefined();
      expect(usersRepository.softDeleteAndRevoke).toHaveBeenCalledWith(1);
    });

    it('throws NotFoundException when user is missing or already deleted', async () => {
      usersRepository.softDeleteAndRevoke.mockResolvedValue(false);

      await expect(usersService.deleteProfile(1)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
