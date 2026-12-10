-- 売買契約書の控え。見積案件に1件だけ紐づける
-- 実行先: 見積システムの Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.sales_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL UNIQUE,
  contract_date date,
  total_amount numeric,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sales_contracts_case_id
  ON public.sales_contracts (case_id);

ALTER TABLE public.sales_contracts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_contracts NO FORCE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_contracts TO anon, authenticated, service_role;

DROP POLICY IF EXISTS sales_contracts_all ON public.sales_contracts;
CREATE POLICY sales_contracts_all ON public.sales_contracts
  FOR ALL TO anon, authenticated, service_role
  USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';

COMMENT ON TABLE public.sales_contracts IS '見積案件に紐づく売買契約書の控え。payload が見積から写した内容と手入力';
