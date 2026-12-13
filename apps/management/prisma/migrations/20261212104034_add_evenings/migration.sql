-- CreateEnum
CREATE TYPE "bar"."EveningStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateTable
CREATE TABLE "bar"."evenings" (
    "id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "project_id" UUID NOT NULL,
    "cash_account_id" UUID NOT NULL,
    "opening_float_cents" INTEGER NOT NULL,
    "status" "bar"."EveningStatus" NOT NULL,
    "opened_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "evenings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bar"."evening_menu_items" (
    "evening_id" UUID NOT NULL,
    "sale_item_id" UUID NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "evening_menu_items_pkey" PRIMARY KEY ("evening_id","sale_item_id")
);

-- CreateIndex
CREATE INDEX "evenings_association_id_status_idx" ON "bar"."evenings"("association_id", "status");

-- CreateIndex
CREATE INDEX "evening_menu_items_sale_item_id_idx" ON "bar"."evening_menu_items"("sale_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "evening_menu_items_evening_id_position_key" ON "bar"."evening_menu_items"("evening_id", "position");

-- AddForeignKey
ALTER TABLE "bar"."evening_menu_items" ADD CONSTRAINT "evening_menu_items_evening_id_fkey" FOREIGN KEY ("evening_id") REFERENCES "bar"."evenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bar"."evening_menu_items" ADD CONSTRAINT "evening_menu_items_sale_item_id_fkey" FOREIGN KEY ("sale_item_id") REFERENCES "bar"."sale_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One open evening at most per cash account (RG-SOI-09)
CREATE UNIQUE INDEX "evenings_open_cash_account_key" ON "bar"."evenings"("cash_account_id") WHERE "status" = 'OPEN';
