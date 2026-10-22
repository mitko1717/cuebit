import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1792655218200 implements MigrationInterface {
    name = 'Init1792655218200'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "telegram_id" bigint NOT NULL, "chat_id" bigint NOT NULL, "username" text, "first_name" text, "role" text NOT NULL DEFAULT 'user', "timezone" text NOT NULL DEFAULT 'Europe/Kyiv', "escalate_hour" integer NOT NULL DEFAULT '9', "default_hour" integer NOT NULL DEFAULT '10', "blocked_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "projects" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "slug" text NOT NULL, "name" text NOT NULL, "emoji" text NOT NULL DEFAULT '📁', "links" jsonb NOT NULL DEFAULT '[]', "context" text NOT NULL DEFAULT '', "context_updated_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6271df0a7aed1d6c0691ce6ac50" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_712290b169dab5963a0d27d0e3" ON "projects" ("user_id", "slug") `);
        await queryRunner.query(`CREATE TABLE "items" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "key" text, "project_id" integer, "kind" text NOT NULL, "emoji" text, "title" text NOT NULL, "body" text NOT NULL DEFAULT '', "links" jsonb NOT NULL DEFAULT '[]', "schedule" text, "cron" text, "run_at" TIMESTAMP WITH TIME ZONE, "timezone" text NOT NULL DEFAULT 'Europe/Kyiv', "escalate" boolean NOT NULL DEFAULT true, "options" jsonb NOT NULL DEFAULT '{}', "check_type" text, "check_config" jsonb NOT NULL DEFAULT '{}', "state" jsonb NOT NULL DEFAULT '{}', "active" boolean NOT NULL DEFAULT true, "next_run_at" TIMESTAMP WITH TIME ZONE, "last_run_at" TIMESTAMP WITH TIME ZONE, "mute_until" TIMESTAMP WITH TIME ZONE, "done_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ba5885359424c15ca6b9e79bcf6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "items_due_idx" ON "items" ("next_run_at") WHERE active`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_323ab5e1c67be3ad90c27e396f" ON "items" ("user_id", "key") WHERE key IS NOT NULL`);
        await queryRunner.query(`CREATE TABLE "occurrences" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "item_id" integer NOT NULL, "status" text NOT NULL DEFAULT 'error', "title" text NOT NULL, "text" text NOT NULL DEFAULT '', "chat_id" bigint, "message_id" integer, "sent_at" TIMESTAMP WITH TIME ZONE, "acted_at" TIMESTAMP WITH TIME ZONE, "snooze_until" TIMESTAMP WITH TIME ZONE, "escalate_at" TIMESTAMP WITH TIME ZONE, "escalated_at" TIMESTAMP WITH TIME ZONE, "attempts" integer NOT NULL DEFAULT '0', "notes" jsonb NOT NULL DEFAULT '[]', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_04fa3cf0bb8ea79b707dbfabe0a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_25f5a40bbcb3b13ce83518654b" ON "occurrences" ("chat_id", "message_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_d58fd80610954fae3573d1c167" ON "occurrences" ("item_id", "created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_4c59ecb466f9ba21fd7112d905" ON "occurrences" ("status") `);
        await queryRunner.query(`ALTER TABLE "projects" ADD CONSTRAINT "FK_bd55b203eb9f92b0c8390380010" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "items" ADD CONSTRAINT "FK_3b934e62fb52bac909e0ddf5422" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "items" ADD CONSTRAINT "FK_a32a0c7e63e79456657be47addd" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "occurrences" ADD CONSTRAINT "FK_fd42de911b6d995a50452d1c3fd" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "occurrences" DROP CONSTRAINT "FK_fd42de911b6d995a50452d1c3fd"`);
        await queryRunner.query(`ALTER TABLE "items" DROP CONSTRAINT "FK_a32a0c7e63e79456657be47addd"`);
        await queryRunner.query(`ALTER TABLE "items" DROP CONSTRAINT "FK_3b934e62fb52bac909e0ddf5422"`);
        await queryRunner.query(`ALTER TABLE "projects" DROP CONSTRAINT "FK_bd55b203eb9f92b0c8390380010"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_4c59ecb466f9ba21fd7112d905"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d58fd80610954fae3573d1c167"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_25f5a40bbcb3b13ce83518654b"`);
        await queryRunner.query(`DROP TABLE "occurrences"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_323ab5e1c67be3ad90c27e396f"`);
        await queryRunner.query(`DROP INDEX "public"."items_due_idx"`);
        await queryRunner.query(`DROP TABLE "items"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_712290b169dab5963a0d27d0e3"`);
        await queryRunner.query(`DROP TABLE "projects"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
