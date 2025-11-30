DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'cost_type'
  ) THEN
    CREATE TYPE cost_type AS ENUM ('fixed', 'non_fixed');
  END IF;
END
$$;

ALTER TABLE public.transaction_categories
  ADD COLUMN IF NOT EXISTS cost_type cost_type;

UPDATE public.transaction_categories
SET cost_type = 'non_fixed'
WHERE cost_type IS NULL;

ALTER TABLE public.transaction_categories
  ALTER COLUMN cost_type SET DEFAULT 'non_fixed';

ALTER TABLE public.transaction_categories
  ALTER COLUMN cost_type SET NOT NULL;
