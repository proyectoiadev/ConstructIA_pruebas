-- ============================================================================
-- SCRIPT DE CORRECCIÓN - Sistema de Comisiones
-- ============================================================================
-- Este script corrige los nombres de gateway en receipts existentes
-- para que coincidan con los nombres configurados en payment_gateways
-- ============================================================================

-- PASO 1: Verificar columna logo_base64 existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'payment_gateways' 
          AND column_name = 'logo_base64'
    ) THEN
        ALTER TABLE payment_gateways 
        ADD COLUMN logo_base64 TEXT;
        
        COMMENT ON COLUMN payment_gateways.logo_base64 IS 'Logo de la pasarela en formato base64';
        
        RAISE NOTICE '✅ Columna logo_base64 agregada a payment_gateways';
    ELSE
        RAISE NOTICE 'ℹ️ Columna logo_base64 ya existe';
    END IF;
END $$;

-- PASO 2: Mostrar pasarelas configuradas y receipts actuales
SELECT 
    'Pasarelas Configuradas:' as info,
    name as pasarela,
    type as tipo,
    status as estado
FROM payment_gateways
ORDER BY name;

SELECT 
    'Receipts por Gateway:' as info,
    gateway_name,
    COUNT(*) as total_receipts,
    SUM(CAST(amount AS DECIMAL)) as volumen_total
FROM receipts
WHERE status = 'paid'
GROUP BY gateway_name
ORDER BY gateway_name;

-- PASO 3: Actualizar receipts de Stripe genérico a la pasarela Stripe configurada
-- Nota: Ajusta el nombre de destino según tu configuración
DO $$
DECLARE
    stripe_gateway_name TEXT;
    sepa_gateway_name TEXT;
    updated_stripe INT;
    updated_sepa INT;
BEGIN
    -- Obtener el nombre de la pasarela Stripe activa
    SELECT name INTO stripe_gateway_name
    FROM payment_gateways
    WHERE type = 'stripe' AND status = 'active'
    LIMIT 1;
    
    -- Obtener el nombre de la pasarela SEPA activa
    SELECT name INTO sepa_gateway_name
    FROM payment_gateways
    WHERE type = 'sepa' AND status = 'active'
    LIMIT 1;
    
    IF stripe_gateway_name IS NOT NULL THEN
        -- Actualizar receipts que usan 'Stripe' genérico
        UPDATE receipts
        SET gateway_name = stripe_gateway_name,
            updated_at = NOW()
        WHERE gateway_name = 'Stripe' 
          AND status = 'paid';
        
        GET DIAGNOSTICS updated_stripe = ROW_COUNT;
        RAISE NOTICE '✅ Actualizados % receipts de Stripe a %', updated_stripe, stripe_gateway_name;
    ELSE
        RAISE NOTICE '⚠️ No se encontró pasarela Stripe activa';
    END IF;
    
    IF sepa_gateway_name IS NOT NULL THEN
        -- Actualizar receipts que usan 'SEPA' genérico
        UPDATE receipts
        SET gateway_name = sepa_gateway_name,
            updated_at = NOW()
        WHERE gateway_name = 'SEPA' 
          AND status = 'paid';
        
        GET DIAGNOSTICS updated_sepa = ROW_COUNT;
        RAISE NOTICE '✅ Actualizados % receipts de SEPA a %', updated_sepa, sepa_gateway_name;
    ELSE
        RAISE NOTICE '⚠️ No se encontró pasarela SEPA activa';
    END IF;
END $$;

-- PASO 4: Verificar actualización
SELECT 
    '📊 Receipts Actualizados:' as info,
    gateway_name,
    COUNT(*) as total_receipts,
    SUM(CAST(amount AS DECIMAL)) as volumen_total,
    MIN(created_at) as primer_receipt,
    MAX(created_at) as ultimo_receipt
FROM receipts
WHERE status = 'paid'
GROUP BY gateway_name
ORDER BY gateway_name;

-- PASO 5: Calcular comisiones por pasarela (simulación)
SELECT 
    '💰 Cálculo de Comisiones Proyectado:' as info,
    pg.name as pasarela,
    pg.type as tipo,
    COUNT(r.id) as transacciones,
    SUM(CAST(r.amount AS DECIMAL)) as volumen,
    CASE 
        WHEN pg.commission_type = 'percentage' THEN 
            SUM(CAST(r.amount AS DECIMAL) * pg.commission_percentage / 100)
        WHEN pg.commission_type = 'fixed' THEN 
            COUNT(r.id) * pg.commission_fixed
        WHEN pg.commission_type = 'mixed' THEN 
            SUM(CAST(r.amount AS DECIMAL) * pg.commission_percentage / 100) + (COUNT(r.id) * pg.commission_fixed)
        ELSE 0
    END as comisiones_calculadas,
    pg.commission_percentage as porcentaje,
    pg.commission_fixed as fijo
FROM payment_gateways pg
LEFT JOIN receipts r ON r.gateway_name = pg.name AND r.status = 'paid'
WHERE pg.status = 'active'
GROUP BY pg.id, pg.name, pg.type, pg.commission_type, pg.commission_percentage, pg.commission_fixed
ORDER BY pg.name;

-- ============================================================================
-- RESULTADO
-- ============================================================================
SELECT '✅ Script de corrección completado exitosamente' as resultado,
       'Las comisiones ahora se calcularán correctamente en el dashboard' as mensaje;
