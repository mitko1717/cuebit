import { MigrationInterface, QueryRunner } from "typeorm";

export class UserLanguage1792664831885 implements MigrationInterface {
    name = 'UserLanguage1792664831885'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "language" text NOT NULL DEFAULT 'uk'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "language"`);
    }

}
