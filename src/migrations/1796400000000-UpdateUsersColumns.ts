import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateUsersColumns1796400000000 implements MigrationInterface {
  name = 'UpdateUsersColumns1796400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "login" TYPE character varying(64), ALTER COLUMN "email" TYPE character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" RENAME COLUMN "bio" TO "description"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" RENAME COLUMN "description" TO "bio"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "email" TYPE character varying, ALTER COLUMN "login" TYPE character varying`,
    );
  }
}
