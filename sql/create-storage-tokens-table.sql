-- Script SQL para crear tabla de compras de tokens de almacenamiento
-- Ejecutar en Supabase SQL Editor

-- Crear tabla storage_token_purchases
CREATE TABLE IF NOT EXISTS public.storage_token_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  token_id TEXT NOT NULL,
  token_size_gb INTEGER NOT NULL,
  price_paid DECIMAL(10,2) NOT NULL,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payment_details JSONB,
  receipt_number TEXT,
  sepa_mandate_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para mejor rendimiento
CREATE INDEX IF NOT EXISTS idx_storage_tokens_client ON public.storage_token_purchases(client_id);
CREATE INDEX IF NOT EXISTS idx_storage_tokens_tenant ON public.storage_token_purchases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_storage_tokens_status ON public.storage_token_purchases(status);

-- RLS Policy - Los clientes solo ven sus propios tokens
ALTER TABLE public.storage_token_purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clients can view their own token purchases"
  ON public.storage_token_purchases
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.users WHERE id = auth.uid()
    )
  );

CREATE POLICY "Service role has full access to token purchases"
  ON public.storage_token_purchases
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Comentarios
COMMENT ON TABLE public.storage_token_purchases IS 'Compras de tokens de almacenamiento adicional por clientes';
COMMENT ON COLUMN public.storage_token_purchases.token_size_gb IS 'Tamaño del token en GB (3 u 8)';
COMMENT ON COLUMN public.storage_token_purchases.price_paid IS 'Precio pagado sin IVA';
COMMENT ON COLUMN public.storage_token_purchases.sepa_mandate_id IS 'ID del mandato SEPA específico para esta compra (separado de suscripción)';

-- Insertar datos de ejemplo (opcional)
-- INSERT INTO public.storage_token_purchases (client_id, tenant_id, token_id, token_size_gb, price_paid, payment_method, status)
-- VALUES ('client-id-here', 'tenant-id-here', 'token_3gb', 3, 29.00, 'stripe', 'active');

SELECT 'Tabla storage_token_purchases creada exitosamente' AS result;
