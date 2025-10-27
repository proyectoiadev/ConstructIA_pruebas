-- ============================================================================
-- CONSTRUCTIA - OPTIMIZACIÓN DE BASE DE DATOS PARA ALTO TRÁFICO
-- ============================================================================
-- ⚠️⚠️⚠️ ADVERTENCIA: ESTE SCRIPT TIENE UN ERROR CONOCIDO ⚠️⚠️⚠️
-- Los comandos VACUUM no pueden ejecutarse dentro de un bloque de transacción
-- 
-- 🔴 NO USES ESTE ARCHIVO - USA LOS NUEVOS SCRIPTS:
-- ✅ 01-optimize-database-indexes.sql (índices)
-- ✅ 02-vacuum-analyze.sql (vacuum - ejecutar línea por línea)
-- 
-- Ver: /app/sql/INSTRUCCIONES-EJECUCION.md para detalles completos
-- ============================================================================

-- ============================================================================
-- ÍNDICES PARA TABLA: tenants
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_tenants_created_at ON tenants(created_at DESC);

-- ============================================================================
-- ÍNDICES PARA TABLA: users
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(active) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_users_tenant_role ON users(tenant_id, role);

-- ============================================================================
-- ÍNDICES PARA TABLA: clients
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_clients_user_id ON clients(user_id);
CREATE INDEX IF NOT EXISTS idx_clients_tenant_id ON clients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_clients_subscription_status ON clients(subscription_status);
CREATE INDEX IF NOT EXISTS idx_clients_subscription_plan ON clients(subscription_plan);
CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_created_at ON clients(created_at DESC);
-- Índice compuesto para queries comunes
CREATE INDEX IF NOT EXISTS idx_clients_status_plan ON clients(subscription_status, subscription_plan);

-- ============================================================================
-- ÍNDICES PARA TABLA: empresas
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_empresas_tenant_id ON empresas(tenant_id);
CREATE INDEX IF NOT EXISTS idx_empresas_cif ON empresas(cif);
CREATE INDEX IF NOT EXISTS idx_empresas_razon_social ON empresas(razon_social);
CREATE INDEX IF NOT EXISTS idx_empresas_created_at ON empresas(created_at DESC);

-- ============================================================================
-- ÍNDICES PARA TABLA: obras
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_obras_tenant_id ON obras(tenant_id);
CREATE INDEX IF NOT EXISTS idx_obras_empresa_id ON obras(empresa_id);
CREATE INDEX IF NOT EXISTS idx_obras_codigo_obra ON obras(codigo_obra);
CREATE INDEX IF NOT EXISTS idx_obras_created_at ON obras(created_at DESC);
-- Índice compuesto para queries por empresa
CREATE INDEX IF NOT EXISTS idx_obras_tenant_empresa ON obras(tenant_id, empresa_id);

-- ============================================================================
-- ÍNDICES PARA TABLA: documentos (CRÍTICO PARA RENDIMIENTO)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_documentos_tenant_id ON documentos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_documentos_entidad ON documentos(entidad_tipo, entidad_id);
CREATE INDEX IF NOT EXISTS idx_documentos_categoria ON documentos(categoria);
CREATE INDEX IF NOT EXISTS idx_documentos_estado ON documentos(estado);
CREATE INDEX IF NOT EXISTS idx_documentos_hash ON documentos(hash_sha256);
CREATE INDEX IF NOT EXISTS idx_documentos_created_at ON documentos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documentos_size ON documentos(size_bytes);
-- Índice compuesto para queries comunes (CRÍTICO)
CREATE INDEX IF NOT EXISTS idx_documentos_tenant_entidad ON documentos(tenant_id, entidad_tipo, entidad_id);
CREATE INDEX IF NOT EXISTS idx_documentos_tenant_estado ON documentos(tenant_id, estado);
CREATE INDEX IF NOT EXISTS idx_documentos_tenant_created ON documentos(tenant_id, created_at DESC);

-- ============================================================================
-- ÍNDICES PARA TABLA: manual_upload_queue (ALTO TRÁFICO ESPERADO)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_queue_tenant_id ON manual_upload_queue(tenant_id);
CREATE INDEX IF NOT EXISTS idx_queue_status ON manual_upload_queue(status);
CREATE INDEX IF NOT EXISTS idx_queue_priority ON manual_upload_queue(priority);
CREATE INDEX IF NOT EXISTS idx_queue_documento_id ON manual_upload_queue(documento_id);
CREATE INDEX IF NOT EXISTS idx_queue_created_at ON manual_upload_queue(created_at ASC); -- FIFO order
-- Índices compuestos para filtros comunes
CREATE INDEX IF NOT EXISTS idx_queue_tenant_status ON manual_upload_queue(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_queue_status_created ON manual_upload_queue(status, created_at ASC);

-- ============================================================================
-- ÍNDICES PARA TABLA: receipts (ALTO VOLUMEN DE CONSULTAS)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_receipts_client_id ON receipts(client_id);
CREATE INDEX IF NOT EXISTS idx_receipts_status ON receipts(status);
CREATE INDEX IF NOT EXISTS idx_receipts_created_at ON receipts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_payment_date ON receipts(payment_date DESC) WHERE payment_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_receipts_gateway ON receipts(gateway_name);
-- Índice compuesto para dashboards financieros
CREATE INDEX IF NOT EXISTS idx_receipts_status_date ON receipts(status, created_at DESC);

-- ============================================================================
-- ÍNDICES PARA TABLA: credenciales_plataforma
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_credenciales_tenant_id ON credenciales_plataforma(tenant_id);
CREATE INDEX IF NOT EXISTS idx_credenciales_platform ON credenciales_plataforma(platform_type);
CREATE INDEX IF NOT EXISTS idx_credenciales_active ON credenciales_plataforma(is_active) WHERE is_active = true;
-- Índice único para evitar duplicados
CREATE UNIQUE INDEX IF NOT EXISTS idx_credenciales_unique ON credenciales_plataforma(tenant_id, platform_type);

-- ============================================================================
-- ÍNDICES PARA TABLA: auditoria (TABLA QUE CRECE RÁPIDAMENTE)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_auditoria_tenant_id ON auditoria(tenant_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_actor ON auditoria(actor_user);
CREATE INDEX IF NOT EXISTS idx_auditoria_accion ON auditoria(accion);
CREATE INDEX IF NOT EXISTS idx_auditoria_created_at ON auditoria(created_at DESC);
-- Índice compuesto para queries de admin
CREATE INDEX IF NOT EXISTS idx_auditoria_tenant_created ON auditoria(tenant_id, created_at DESC);

-- ============================================================================
-- ÍNDICES PARA TABLA: storage_token_purchases (NUEVA)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_storage_tokens_client ON storage_token_purchases(client_id);
CREATE INDEX IF NOT EXISTS idx_storage_tokens_tenant ON storage_token_purchases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_storage_tokens_status ON storage_token_purchases(status) WHERE status = 'active';

-- ============================================================================
-- VACUUM Y ANALYZE PARA OPTIMIZAR ESTADÍSTICAS
-- ============================================================================
VACUUM ANALYZE tenants;
VACUUM ANALYZE users;
VACUUM ANALYZE clients;
VACUUM ANALYZE empresas;
VACUUM ANALYZE obras;
VACUUM ANALYZE documentos;
VACUUM ANALYZE manual_upload_queue;
VACUUM ANALYZE receipts;
VACUUM ANALYZE credenciales_plataforma;
VACUUM ANALYZE auditoria;

-- ============================================================================
-- VERIFICAR ÍNDICES CREADOS
-- ============================================================================
SELECT 
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('tenants', 'users', 'clients', 'empresas', 'obras', 'documentos', 'manual_upload_queue', 'receipts', 'auditoria')
ORDER BY tablename, indexname;

-- ============================================================================
-- RESULTADO ESPERADO
-- ============================================================================
-- ✅ Índices creados para todas las tablas críticas
-- ✅ Queries optimizadas para filtros comunes
-- ✅ Índices compuestos para joins frecuentes
-- ✅ Índices parciales para estados activos
-- ✅ Unique constraints para integridad de datos
-- ✅ Estadísticas actualizadas con VACUUM ANALYZE
-- 
-- IMPACTO ESPERADO:
-- - Queries 10-100x más rápidas en tablas grandes
-- - getAllClients() optimizada con índices
-- - Búsquedas de documentos instantáneas
-- - Filtros en cola manual ultra-rápidos
-- - Dashboards financieros sin lag
-- ============================================================================
