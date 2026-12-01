import { BadRequestException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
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
    softDeleteAndRevoke: ReturnType<
      typeof vi.fn<UsersRepository['softDeleteAndRevoke']>
    >;
  };

  beforeEach(() => {
    usersRepository = {
      findProfileById: vi.fn<UsersRepository['findProfileById']>(),
      findPaginated: vi.fn<UsersRepository['findPaginated']>(),
      updateProfileById: vi.fn<UsersRepository['updateProfileById']>(),
      softDeleteAndRevoke: vi.fn<UsersRepository['softDeleteAndRevoke']>(),
    };

    usersService = new UsersService(
      usersRepository as unknown as UsersRepository,
    );
  });

  describe('getProfile', () => {
    it('returns profile when user exists', async () => {
      const profile = {
        id: 1,
        login: 'alice',
        email: 'alice@example.test',
        age: 25,
        bio: 'Bio',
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
        { id: 1, login: 'alice', age: 25, bio: 'Bio 1' },
        { id: 2, login: 'alex', age: 30, bio: 'Bio 2' },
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

    it('updates only defined fields and returns refreshed profile', async () => {
      const updatedProfile = {
        id: 1,
        login: 'alice',
        email: 'alice@example.test',
        age: 26,
        bio: 'Updated bio',
      };
      usersRepository.updateProfileById.mockResolvedValue(true);
      usersRepository.findProfileById.mockResolvedValue(updatedProfile);

      const result = await usersService.updateProfile(1, {
        age: 26,
        bio: 'Updated bio',
      });

      expect(usersRepository.updateProfileById).toHaveBeenCalledWith(1, {
        age: 26,
        bio: 'Updated bio',
      });
      expect(result).toEqual(updatedProfile);
    });

    it('throws NotFoundException when target user is missing or deleted', async () => {
      usersRepository.updateProfileById.mockResolvedValue(false);

      await expect(
        usersService.updateProfile(1, { bio: 'New' }),
      ).rejects.toThrow(NotFoundException);
      expect(usersRepository.findProfileById).not.toHaveBeenCalled();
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
