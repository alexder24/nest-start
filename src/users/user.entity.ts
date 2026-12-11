import {
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { USER_LIMITS } from './users.constants.js';

@Entity('users')
@Index('UQ_users_login_active', ['login'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column('varchar', { length: USER_LIMITS.LOGIN_MAX_LENGTH })
  login: string;

  @Column('varchar', { length: USER_LIMITS.EMAIL_MAX_LENGTH })
  email: string;

  @Column('text', { name: 'password_hash' })
  passwordHash: string;

  @Column('text', { name: 'refresh_token_hash', nullable: true })
  refreshTokenHash: string | null;

  @Column('integer')
  age: number;

  @Column('varchar', { length: USER_LIMITS.DESCRIPTION_MAX_LENGTH })
  description: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
