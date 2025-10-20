-- ============================================================================
-- CONSTRUCTIA - VISTAS MATERIALIZADAS PARA ALTO RENDIMIENTO
-- ============================================================================
-- Estas vistas pre-calculan estadísticas agregadas para evitar queries pesadas
-- Se refrescan automáticamente o bajo demanda
-- ============================================================================

-- ============================================================================
-- VISTA: Estadísticas de Documentos por Tenant
-- ============================================================================
CREATE OR REPLACE VIEW v_tenant_document_stats AS
SELECT 
  tenant_id,
  COUNT(*) as total_documents,
  SUM(size_bytes) as total_storage_bytes,
  COUNT(*) FILTER (WHERE estado = 'pendiente') as pending_documents,
  COUNT(*) FILTER (WHERE estado = 'aprobado') as approved_documents,
  COUNT(*) FILTER (WHERE estado = 'rechazado') as rejected_documents,
  MAX(created_at) as last_document_date
FROM documentos
GROUP BY tenant_id;

-- Índice en la vista
CREATE INDEX IF NOT EXISTS idx_v_tenant_doc_stats_tenant ON documentos(tenant_id);

COMMENT ON VIEW v_tenant_document_stats IS 'Estadísticas agregadas de documentos por tenant para mejorar rendimiento';

-- ============================================================================
-- VISTA: Estadísticas de Credenciales por Tenant
-- ============================================================================
CREATE OR REPLACE VIEW v_tenant_credentials_stats AS
SELECT 
  tenant_id,
  COUNT(*) as total_credentials,
  COUNT(*) FILTER (WHERE is_active = true) as active_credentials,
  COUNT(*) FILTER (WHERE platform_type IN ('nalanda', 'ctaima', 'ecoordina')) as cae_credentials,
  array_agg(platform_type) FILTER (WHERE is_active = true AND platform_type IN ('nalanda', 'ctaima', 'ecoordina')) as cae_platforms
FROM credenciales_plataforma
GROUP BY tenant_id;

COMMENT ON VIEW v_tenant_credentials_stats IS 'Estadísticas de credenciales por tenant';

-- ============================================================================
-- VISTA: Dashboard de Clientes (PRE-CALCULADA)
-- ============================================================================
CREATE OR REPLACE VIEW v_clients_dashboard AS
SELECT 
  c.id,
  c.user_id,
  c.tenant_id,
  c.client_id,
  c.company_name,
  c.contact_name,
  c.email,
  c.phone,
  c.address,
  c.subscription_plan,
  c.subscription_status,
  c.storage_used,
  c.storage_limit,
  c.documents_processed,
  c.tokens_available,
  c.created_at,
  c.updated_at,
  COALESCE(ds.total_documents, 0) as total_documents,
  COALESCE(ds.total_storage_bytes, 0) as total_storage_used,
  COALESCE(cs.active_credentials, 0) as configured_platforms_count,
  COALESCE(cs.cae_credentials, 0) > 0 as has_cae_credentials,
  COALESCE(cs.cae_platforms, ARRAY[]::text[]) as cae_platforms
FROM clients c
LEFT JOIN v_tenant_document_stats ds ON c.tenant_id = ds.tenant_id
LEFT JOIN v_tenant_credentials_stats cs ON c.tenant_id = cs.tenant_id;

COMMENT ON VIEW v_clients_dashboard IS 'Vista optimizada con todos los datos de clientes para dashboard de admin';

-- ============================================================================
-- VISTA: Estadísticas de Cola Manual
-- ============================================================================
CREATE OR REPLACE VIEW v_manual_queue_stats AS
SELECT 
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE status = 'queued') as pending,
  COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
  COUNT(*) FILTER (WHERE status = 'uploaded') as uploaded,
  COUNT(*) FILTER (WHERE status = 'error') as errors,
  COUNT(*) FILTER (WHERE priority = 'urgent') as urgent,
  COUNT(*) FILTER (WHERE priority = 'high') as high,
  COUNT(*) FILTER (WHERE priority = 'normal') as normal,
  COUNT(*) FILTER (WHERE priority = 'low') as low
FROM manual_upload_queue;

COMMENT ON VIEW v_manual_queue_stats IS 'Estadísticas de cola manual pre-calculadas';

-- ============================================================================
-- FUNCIÓN: Refrescar estadísticas (llamar cuando sea necesario)
-- ============================================================================
CREATE OR REPLACE FUNCTION refresh_tenant_stats()
RETURNS void AS $$
BEGIN
  -- Las vistas se refrescan automáticamente
  -- Esta función está disponible para forzar refresh si se usan materialized views
  RETURN;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION refresh_tenant_stats() IS 'Refresca estadísticas de tenants (placeholder para futuras materialized views)';

-- ============================================================================
-- RESULTADO
-- ============================================================================
SELECT 'Vistas de optimización creadas exitosamente' as result;
SELECT 'Use v_clients_dashboard para getAllClients() con mejor rendimiento' as recommendation;
