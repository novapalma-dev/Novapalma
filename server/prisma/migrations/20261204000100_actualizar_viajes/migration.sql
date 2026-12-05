BEGIN;

-- Algunas instalaciones ya incorporaron el esquema mediante prisma db push.
DO $$
BEGIN
    IF to_regtype('"ProductType"') IS NULL THEN
        CREATE TYPE "ProductType" AS ENUM ('FRUTO', 'COMPOST');
    END IF;
END $$;

ALTER TABLE "trips"
    ADD COLUMN IF NOT EXISTS "producto" "ProductType",
    ADD COLUMN IF NOT EXISTS "destino" VARCHAR(150),
    ADD COLUMN IF NOT EXISTS "empresa" VARCHAR(100),
    ADD COLUMN IF NOT EXISTS "porcentajeConductor" DECIMAL(5,2) DEFAULT 1.00,
    ADD COLUMN IF NOT EXISTS "valorConductor" DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS "usoAcpm" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "valorAcpm" DECIMAL(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS "valorFerry" DECIMAL(12,2) DEFAULT 0.00;

DO $$
BEGIN
    IF EXISTS (SELECT FROM "trips" WHERE "producto" IS NULL) THEN
        RAISE EXCEPTION 'Hay viajes históricos sin producto. Antes de reintentar, incorpore producto (ProductType) y asigne FRUTO o COMPOST a cada viaje según su tiquete.';
    END IF;

    IF EXISTS (SELECT FROM information_schema.columns WHERE table_schema = current_schema()
               AND table_name = 'trips' AND column_name = 'tipoViaje') THEN
        CREATE SCHEMA IF NOT EXISTS novapalma_historico;
        CREATE TABLE novapalma_historico.viajes_anteriores AS
            SELECT id, ticket, "tipoViaje", "tipoPago", "consumoAcpm" FROM "trips";
        UPDATE "trips" SET "usoAcpm" = true WHERE "consumoAcpm" > 0;
        ALTER TABLE "trips" DROP COLUMN "tipoViaje", DROP COLUMN "tipoPago";
    END IF;

    IF to_regclass('rate_tariffs') IS NOT NULL THEN
        CREATE SCHEMA IF NOT EXISTS novapalma_historico;
        ALTER TABLE rate_tariffs SET SCHEMA novapalma_historico;
    END IF;
    IF to_regtype('"TripType"') IS NOT NULL THEN
        CREATE SCHEMA IF NOT EXISTS novapalma_historico;
        ALTER TYPE "TripType" SET SCHEMA novapalma_historico;
    END IF;
    IF to_regtype('"PaymentType"') IS NOT NULL THEN
        CREATE SCHEMA IF NOT EXISTS novapalma_historico;
        ALTER TYPE "PaymentType" SET SCHEMA novapalma_historico;
    END IF;
END $$;

ALTER TABLE "trips" ALTER COLUMN "producto" SET NOT NULL,
    ALTER COLUMN "ticket" TYPE INTEGER USING "ticket"::INTEGER;

COMMIT;
