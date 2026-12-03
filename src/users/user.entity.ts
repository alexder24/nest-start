import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  DeleteDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column('varchar', { length: 64, unique: true })
  login: string;

  @Column('varchar', { length: 255, unique: true })
  email: string;

  @Column('text', { name: 'password_hash' })
  passwordHash: string;

  @Column('text', { name: 'refresh_token_hash', nullable: true })
  refreshTokenHash: string | null;

  @Column('integer')
  age: number;

  @Column('varchar', { length: 1000 })
  bio: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
