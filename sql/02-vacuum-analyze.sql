-- ============================================================================
-- CONSTRUCTIA - VACUUM Y ANALYZE PARA OPTIMIZAR ESTADÍSTICAS
-- ============================================================================
-- ⚠️ IMPORTANTE: Este script debe ejecutarse FUERA de un bloque de transacción
-- ⚠️ En Supabase SQL Editor, ejecuta cada comando INDIVIDUALMENTE (uno por uno)
-- ⚠️ NO selecciones todo y presiones Run - ejecuta línea por línea
-- ============================================================================

-- Ejecuta estos comandos UNO POR UNO:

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

VACUUM ANALYZE storage_token_purchases;

-- ============================================================================
-- RESULTADO ESPERADO
-- ============================================================================
-- ✅ Estadísticas de la base de datos actualizadas
-- ✅ Espacio de almacenamiento recuperado
-- ✅ Query planner optimizado con datos actuales
-- ✅ Mejor rendimiento en consultas complejas
-- ============================================================================
