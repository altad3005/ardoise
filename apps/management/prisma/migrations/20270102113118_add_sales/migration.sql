-- CreateEnum
CREATE TYPE "bar"."PaymentStatus" AS ENUM ('PAID', 'TAB');

-- CreateEnum
CREATE TYPE "bar"."StockMovementType" AS ENUM ('SALE');

-- AlterTable
ALTER TABLE "bar"."association_products" ADD COLUMN     "average_unit_cost_cents" DECIMAL(14,4),
ADD COLUMN     "current_stock" DECIMAL(14,4) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "bar"."sales" (
    "id" UUID NOT NULL,
    "evening_id" UUID NOT NULL,
    "bartender_id" UUID NOT NULL,
    "confirmed_at" TIMESTAMPTZ(3) NOT NULL,
    "payment_status" "bar"."PaymentStatus" NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bar"."sale_lines" (
    "id" UUID NOT NULL,
    "sale_id" UUID NOT NULL,
    "sale_item_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,

    CONSTRAINT "sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bar"."stock_movements" (
    "id" UUID NOT NULL,
    "association_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "type" "bar"."StockMovementType" NOT NULL,
    "quantity" DECIMAL(14,4) NOT NULL,
    "unit_cost_cents" DECIMAL(14,4),
    "source_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sales_evening_id_idx" ON "bar"."sales"("evening_id");

-- CreateIndex
CREATE INDEX "sale_lines_sale_item_id_idx" ON "bar"."sale_lines"("sale_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "sale_lines_sale_id_sale_item_id_key" ON "bar"."sale_lines"("sale_id", "sale_item_id");

-- CreateIndex
CREATE INDEX "stock_movements_association_id_product_id_idx" ON "bar"."stock_movements"("association_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_movements_source_id_idx" ON "bar"."stock_movements"("source_id");

-- AddForeignKey
ALTER TABLE "bar"."sales" ADD CONSTRAINT "sales_evening_id_fkey" FOREIGN KEY ("evening_id") REFERENCES "bar"."evenings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bar"."sale_lines" ADD CONSTRAINT "sale_lines_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "bar"."sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bar"."sale_lines" ADD CONSTRAINT "sale_lines_sale_item_id_fkey" FOREIGN KEY ("sale_item_id") REFERENCES "bar"."sale_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bar"."stock_movements" ADD CONSTRAINT "stock_movements_association_id_product_id_fkey" FOREIGN KEY ("association_id", "product_id") REFERENCES "bar"."association_products"("association_id", "product_id") ON DELETE RESTRICT ON UPDATE CASCADE;
