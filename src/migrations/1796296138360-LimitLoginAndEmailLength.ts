import { MigrationInterface, QueryRunner } from "typeorm";

export class LimitLoginAndEmailLength1796296138360 implements MigrationInterface {
    name = 'LimitLoginAndEmailLength1796296138360'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "login" TYPE character varying(64)`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" TYPE character varying(255)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" TYPE character varying`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "login" TYPE character varying`);
    }

}
