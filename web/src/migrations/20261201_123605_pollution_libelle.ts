import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'

export async function up({ db, payload: _payload, req: _req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_submissions_pollution" AS ENUM('hydrocarbures', 'rejet-industriel', 'nuisance-olfactive', 'mortalite-poissons', 'depot-sauvage', 'vegetaux');
  ALTER TABLE "submissions" ALTER COLUMN "pollution" SET DATA TYPE "public"."enum_submissions_pollution" USING "pollution"::"public"."enum_submissions_pollution";`)
}

export async function down({ db, payload: _payload, req: _req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "submissions" ALTER COLUMN "pollution" SET DATA TYPE varchar;
  DROP TYPE "public"."enum_submissions_pollution";`)
}
