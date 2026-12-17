import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDeletedAt1796025586091 implements MigrationInterface {
    name = 'AddDeletedAt1796025586091'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "deleted_at"`);
    }

}
