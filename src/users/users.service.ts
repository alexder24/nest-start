import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { GetUsersQueryDto } from './dto/get-users-query.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import {
  UsersRepository,
  type UpdateUserProfileData,
  type UserListItem,
  type UserProfile,
} from './users.repository.js';

export type { UserListItem, UserProfile };

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getProfile(userId: number): Promise<UserProfile> {
    const user = await this.usersRepository.findProfileById(userId);

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return user;
  }

  async findAll(query: GetUsersQueryDto): Promise<{
    items: UserListItem[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  }> {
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
    if (dto.bio !== undefined) updates.bio = dto.bio;

    if (Object.keys(updates).length === 0) {
      throw new BadRequestException(
        'Передайте хотя бы одно поле для обновления',
      );
    }

    const updated = await this.usersRepository.updateProfileById(
      userId,
      updates,
    );

    if (!updated) {
      throw new NotFoundException('Пользователь не найден');
    }

    return this.getProfile(userId);
  }

  async deleteProfile(userId: number): Promise<void> {
    const deleted = await this.usersRepository.softDeleteAndRevoke(userId);

    if (!deleted) {
      throw new NotFoundException('Пользователь не найден');
    }
  }
}
