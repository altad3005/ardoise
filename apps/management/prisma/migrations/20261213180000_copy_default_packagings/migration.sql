-- Keep only the packagings of the known formats
CREATE TEMPORARY TABLE "known_formats" ("label" TEXT PRIMARY KEY, "unit_count" DECIMAL(12,4) NOT NULL);

INSERT INTO "known_formats" ("label", "unit_count") VALUES
  ('pack de 4', 4),
  ('pack de 6', 6),
  ('carton de 6', 6),
  ('carton de 12', 12),
  ('bac de 12', 12),
  ('bac de 24', 24),
  ('pack de 24', 24);

DELETE FROM "bar"."packagings"
WHERE "association_id" IS NOT NULL
  AND lower("label") NOT IN (SELECT "label" FROM "known_formats");

UPDATE "bar"."packagings" AS "packaging"
SET "label" = "format"."label", "unit_count" = "format"."unit_count"
FROM "known_formats" AS "format"
WHERE "packaging"."association_id" IS NOT NULL
  AND lower("packaging"."label") = "format"."label";

DELETE FROM "bar"."packagings" AS "duplicate"
USING "bar"."packagings" AS "kept"
WHERE "duplicate"."association_id" = "kept"."association_id"
  AND "duplicate"."product_id" = "kept"."product_id"
  AND "duplicate"."label" = "kept"."label"
  AND "duplicate"."id" > "kept"."id";

DROP TABLE "known_formats";

-- CreateIndex
CREATE UNIQUE INDEX "packagings_association_id_product_id_label_key" ON "bar"."packagings"("association_id", "product_id", "label");

-- Give each association its own copy of the default packagings
INSERT INTO "bar"."packagings" ("id", "product_id", "association_id", "label", "unit_count")
SELECT gen_random_uuid(), "default"."product_id", "activation"."association_id", "default"."label", "default"."unit_count"
FROM "bar"."packagings" AS "default"
JOIN "bar"."association_products" AS "activation" ON "activation"."product_id" = "default"."product_id"
WHERE "default"."association_id" IS NULL
ON CONFLICT DO NOTHING;
