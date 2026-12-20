-- CreateTable
CREATE TABLE "store_settings" (
    "id" TEXT NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT true,
    "closed_message" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id")
);
