import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AUTH_MESSAGES } from '../auth/auth.constants.js';
import { PasswordHasher } from '../auth/password-hasher.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { GetUsersQueryDto } from './dto/get-users-query.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { UsersListResponseDto } from './dto/user-response.dto.js';
import { USER_MESSAGES } from './users.constants.js';
import {
  UsersRepository,
  type UpdateUserProfileData,
  type UserListItem,
  type UserProfile,
} from './users.repository.js';

export type { UserListItem, UserProfile };

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async getProfile(userId: number): Promise<UserProfile> {
    const user = await this.usersRepository.findProfileById(userId);

    if (!user) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND);
    }

    return user;
  }

  async findAll(query: GetUsersQueryDto): Promise<UsersListResponseDto> {
    const { page, limit, search } = query;
    const { items, total } = await this.usersRepository.findPaginated({
      page,
      limit,
      search,
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateProfile(
    userId: number,
    dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    const updates: UpdateUserProfileData = {};

    if (dto.login !== undefined) updates.login = dto.login;
    if (dto.email !== undefined) updates.email = dto.email;
    if (dto.age !== undefined) updates.age = dto.age;
    if (dto.description !== undefined) updates.description = dto.description;

    if (Object.keys(updates).length === 0) {
      throw new BadRequestException(USER_MESSAGES.EMPTY_UPDATE);
    }

    const updated = await this.usersRepository.updateProfileById(
      userId,
      updates,
    );

    if (!updated) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND);
    }

    return updated;
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(AUTH_MESSAGES.SAME_NEW_PASSWORD);
    }

    const user = await this.usersRepository.findActivePasswordById(userId);

    if (!user) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND);
    }

    const isPasswordValid = await this.passwordHasher.verify(
      user.passwordHash,
      dto.currentPassword,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CURRENT_PASSWORD);
    }

    const newPasswordHash = await this.passwordHasher.hash(dto.newPassword);
    const updated = await this.usersRepository.updatePasswordAndRevoke(
      userId,
      newPasswordHash,
    );

    if (!updated) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND);
    }
  }

  async deleteProfile(userId: number): Promise<void> {
    const deleted = await this.usersRepository.softDeleteAndRevoke(userId);

    if (!deleted) {
      throw new NotFoundException(USER_MESSAGES.NOT_FOUND);
    }
  }
}
