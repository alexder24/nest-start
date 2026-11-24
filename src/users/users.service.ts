import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, IsNull, type Repository } from 'typeorm';
import { User } from './user.entity.js';
import type { GetUsersQueryDto } from './dto/get-users-query.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';

export interface UserProfile {
  id: number;
  login: string;
  email: string;
  age: number;
  bio: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  private toPublicProfile(user: User): UserProfile {
    return {
      id: user.id,
      login: user.login,
      email: user.email,
      age: user.age,
      bio: user.bio,
    };
  }

  async getProfile(userId: number): Promise<UserProfile> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        login: true,
        email: true,
        age: true,
        bio: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return this.toPublicProfile(user);
  }

  async findAll(query: GetUsersQueryDto) {
    const { page, limit } = query;
    const search = query.search?.trim();
    const where = search ? { login: ILike(`%${search}%`) } : {};

    const [users, total] = await this.usersRepository.findAndCount({
      where,
      select: {
        id: true,
        login: true,
        email: true,
        age: true,
        bio: true,
      },
      order: { id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: users.map((user) => this.toPublicProfile(user)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const updates: Partial<Pick<User, 'login' | 'email' | 'age' | 'bio'>> = {};

    if (dto.login !== undefined) updates.login = dto.login;
    if (dto.email !== undefined) updates.email = dto.email;
    if (dto.age !== undefined) updates.age = dto.age;
    if (dto.bio !== undefined) updates.bio = dto.bio;

    if (Object.keys(updates).length === 0) {
      throw new BadRequestException(
        'Передайте хотя бы одно поле для обновления',
      );
    }

    const result = await this.usersRepository.update(
      { id: userId, deletedAt: IsNull() },
      updates,
    );

    if (!result.affected) {
      throw new NotFoundException('Пользователь не найден');
    }

    return this.getProfile(userId);
  }

  async deleteProfile(userId: number): Promise<void> {
    await this.usersRepository.manager.transaction(async (manager) => {
      const usersRepository = manager.getRepository(User);
      const updateResult = await usersRepository.update(
        { id: userId, deletedAt: IsNull() },
        { refreshTokenHash: null },
      );
      if (!updateResult.affected) {
        throw new NotFoundException('Пользователь не найден');
      }
      await usersRepository.softDelete({ id: userId, deletedAt: IsNull() });
    });
  }
}
