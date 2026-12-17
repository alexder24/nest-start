import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, IsNull, type Repository } from 'typeorm';
import { escapeLikePattern } from '../common/utils/string-transforms.js';
import { User } from './user.entity.js';

export interface UserProfile {
  id: number;
  login: string;
  email: string;
  age: number;
  description: string;
}

export interface UserListItem {
  id: number;
  login: string;
  age: number;
  description: string;
}

export interface CreateUserData {
  login: string;
  email: string;
  age: number;
  description: string;
  passwordHash: string;
}

export interface AuthUserCredentials {
  id: number;
  passwordHash: string;
}

export interface AuthUserRefreshState {
  id: number;
  refreshTokenHash: string | null;
}

export interface FindUsersParams {
  page: number;
  limit: number;
  search?: string;
}

export type UpdateUserProfileData = Partial<
  Pick<User, 'login' | 'email' | 'age' | 'description'>
>;

const PROFILE_COLUMNS: readonly (keyof UserProfile)[] = [
  'id',
  'login',
  'email',
  'age',
  'description',
];

function isUserProfile(value: unknown): value is UserProfile {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    'login' in value &&
    typeof value.login === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'age' in value &&
    typeof value.age === 'number' &&
    'description' in value &&
    typeof value.description === 'string'
  );
}

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async createWithRefreshToken<T>(
    data: CreateUserData,
    createSession: (user: UserProfile) => Promise<{
      refreshTokenHash: string;
      result: T;
    }>,
  ): Promise<T> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(User);
      const user = repo.create(data);
      const savedUser = await repo.save(user);

      const profile: UserProfile = {
        id: savedUser.id,
        login: savedUser.login,
        email: savedUser.email,
        age: savedUser.age,
        description: savedUser.description,
      };

      const { refreshTokenHash, result } = await createSession(profile);
      await repo.update(savedUser.id, { refreshTokenHash });

      return result;
    });
  }

  findActiveAuthByLogin(login: string): Promise<AuthUserCredentials | null> {
    return this.usersRepository.findOne({
      where: { login },
      select: { id: true, passwordHash: true },
    });
  }

  findActivePasswordById(userId: number): Promise<AuthUserCredentials | null> {
    return this.usersRepository.findOne({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
  }

  findActiveAuthById(id: number): Promise<AuthUserRefreshState | null> {
    return this.usersRepository.findOne({
      where: { id },
      select: { id: true, refreshTokenHash: true },
    });
  }

  existsActiveById(userId: number): Promise<boolean> {
    return this.usersRepository.existsBy({ id: userId });
  }

  async saveRefreshTokenHashIfPasswordMatches(
    userId: number,
    expectedPasswordHash: string,
    refreshTokenHash: string,
  ): Promise<boolean> {
    const result = await this.usersRepository.update(
      {
        id: userId,
        passwordHash: expectedPasswordHash,
        deletedAt: IsNull(),
      },
      { refreshTokenHash },
    );
    return Boolean(result.affected);
  }

  async revokeRefreshToken(userId: number): Promise<void> {
    await this.usersRepository.update(
      { id: userId, deletedAt: IsNull() },
      { refreshTokenHash: null },
    );
  }

  async rotateRefreshTokenHash(
    userId: number,
    expectedHash: string,
    newHash: string,
  ): Promise<boolean> {
    const result = await this.usersRepository.update(
      { id: userId, refreshTokenHash: expectedHash, deletedAt: IsNull() },
      { refreshTokenHash: newHash },
    );
    return Boolean(result.affected);
  }

  findProfileById(userId: number): Promise<UserProfile | null> {
    return this.usersRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        login: true,
        email: true,
        age: true,
        description: true,
      },
    });
  }

  async findPaginated({
    page,
    limit,
    search,
  }: FindUsersParams): Promise<{ items: UserListItem[]; total: number }> {
    const trimmedSearch = search?.trim();
    const where = trimmedSearch
      ? { login: ILike(`%${escapeLikePattern(trimmedSearch)}%`) }
      : {};

    const [items, total] = await this.usersRepository.findAndCount({
      where,
      select: {
        id: true,
        login: true,
        age: true,
        description: true,
      },
      order: { id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { items, total };
  }

  async updateProfileById(
    userId: number,
    updates: UpdateUserProfileData,
  ): Promise<UserProfile | null> {
    const result = await this.usersRepository
      .createQueryBuilder()
      .update(User)
      .set(updates)
      .where('id = :id AND deleted_at IS NULL', { id: userId })
      .returning([...PROFILE_COLUMNS])
      .execute();

    const raw: unknown = result.raw;
    if (!Array.isArray(raw) || raw.length === 0) {
      return null;
    }

    const row: unknown = raw[0];
    if (!isUserProfile(row)) {
      throw new Error('Unexpected returning row shape from users update');
    }

    return row;
  }

  async updatePasswordAndRevoke(
    userId: number,
    passwordHash: string,
  ): Promise<boolean> {
    const result = await this.usersRepository.update(
      { id: userId, deletedAt: IsNull() },
      { passwordHash, refreshTokenHash: null },
    );
    return Boolean(result.affected);
  }

  softDeleteAndRevoke(userId: number): Promise<boolean> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(User);
      const updateResult = await repo.update(
        { id: userId, deletedAt: IsNull() },
        { refreshTokenHash: null },
      );

      if (!updateResult.affected) {
        return false;
      }

      await repo.softDelete({ id: userId, deletedAt: IsNull() });
      return true;
    });
  }
}
