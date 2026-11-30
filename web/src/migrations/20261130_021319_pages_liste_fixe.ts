import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Pages à liste fixe : les droits « créer » et « supprimer » n'existent plus.
  // Les retirer d'abord, sinon la conversion vers le nouveau type échouerait.
  await db.execute(sql`
   DELETE FROM "users_permissions" WHERE "value" IN ('pages:create', 'pages:delete');
   ALTER TABLE "users_permissions" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions";
  CREATE TYPE "public"."enum_users_permissions" AS ENUM('articles:read', 'articles:create', 'articles:update', 'articles:publish', 'articles:delete', 'pages:read', 'pages:update', 'pages:publish', 'services:read', 'services:create', 'services:update', 'services:publish', 'services:delete', 'projects:read', 'projects:create', 'projects:update', 'projects:publish', 'projects:delete', 'media:read', 'media:create', 'media:update', 'media:delete', 'users:read', 'users:create', 'users:update', 'users:delete');
  ALTER TABLE "users_permissions" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_permissions" USING "value"::"public"."enum_users_permissions";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_users_permissions" ADD VALUE 'pages:create' BEFORE 'pages:update';
  ALTER TYPE "public"."enum_users_permissions" ADD VALUE 'pages:delete' BEFORE 'services:read';`)
}
