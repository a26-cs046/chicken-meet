ALTER TABLE "users" RENAME COLUMN "email" TO "name";

UPDATE "users"
SET "name" = 'Admin Warung'
WHERE "name" = 'admin@gmail.com';

ALTER INDEX "users_email_key" RENAME TO "users_name_key";
