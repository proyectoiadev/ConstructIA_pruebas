# 🔧 SOLUCIÓN COMPLETA - Error de Logo y Comisiones en 0

## 🐛 Problemas Identificados

### 1. Error Guardando Logo
**Error:** `Could not find the 'logo_base64' column of 'payment_gateways' in the schema cache`
**Causa:** La columna `logo_base64` no existe en la tabla `payment_gateways` de Supabase
**Estado:** ⚠️ Requiere ejecución de script SQL

### 2. Comisiones en 0
**Problema:** Todas las pasarelas muestran €0 en comisiones
**Causa:** Los receipts existentes usan nombres genéricos ('Stripe', 'SEPA') que no coinciden con los nombres reales de las pasarelas configuradas ('ConstructIA Billing', 'Stripe Principal', etc.)
**Estado:** ⚠️ Requiere ejecución de script SQL

---

## ✅ SOLUCIÓN PASO A PASO

### Paso 1: Agregar Columna logo_base64 (OBLIGATORIO)

**Opción A - Script Automático (RECOMENDADO):**
1. Ve a Supabase SQL Editor
2. Copia y pega el contenido de `/app/sql/fix-commissions-system.sql`
3. Presiona "Run"
4. ✅ Esto corregirá AMBOS problemas automáticamente

**Opción B - Script Manual:**
Si prefieres solo agregar la columna del logo:
1. Ve a Supabase SQL Editor
2. Ejecuta:
```sql
ALTER TABLE payment_gateways 
ADD COLUMN IF NOT EXISTS logo_base64 TEXT;

COMMENT ON COLUMN payment_gateways.logo_base64 IS 'Logo de la pasarela en formato base64';
```

### Paso 2: Actualizar Nombres de Pasarelas en Receipts (OBLIGATORIO)

Si ejecutaste la Opción A del Paso 1, esto ya está hecho. Si no:

1. Ve a Supabase SQL Editor
2. Ejecuta el script de verificación para ver tus pasarelas:
```sql
SELECT name, type, status 
FROM payment_gateways 
WHERE status = 'active';
```

3. Anota los nombres EXACTOS (ej: "ConstructIA Billing", "SEPA Directo")

4. Actualiza los receipts para usar esos nombres:
```sql
-- Para Stripe
UPDATE receipts
SET gateway_name = 'ConstructIA Billing'  -- Reemplaza con tu nombre real
WHERE gateway_name = 'Stripe' AND status = 'paid';

-- Para SEPA
UPDATE receipts
SET gateway_name = 'SEPA Directo'  -- Reemplaza con tu nombre real
WHERE gateway_name = 'SEPA' AND status = 'paid';
```

### Paso 3: Verificar Corrección

1. En Supabase SQL Editor, ejecuta:
```sql
SELECT 
    gateway_name,
    COUNT(*) as total_receipts,
    SUM(CAST(amount AS DECIMAL)) as volumen_total
FROM receipts
WHERE status = 'paid'
GROUP BY gateway_name;
```

2. Deberías ver los nombres de tus pasarelas configuradas (no 'Stripe' o 'SEPA' genéricos)

### Paso 4: Refrescar Dashboard

1. Ve al Módulo Financiero en la aplicación
2. Presiona el botón de actualizar (🔄)
3. Las comisiones ahora deberían mostrar valores reales

---

## 📊 Resultado Esperado

**ANTES:**
```
ConstructIA Billing: €0 comisiones, 0.00% tasa
Stripe Principal: €0 comisiones, 0.00% tasa
SEPA Directo: €0 comisiones, 0.00% tasa
```

**DESPUÉS:**
```
ConstructIA Billing: €4 comisiones, 2.99% tasa (con valores reales)
Stripe Principal: €X comisiones, X.XX% tasa (calculado)
SEPA Directo: €X comisiones, X.XX% tasa (calculado)
```

---

## 🔍 Verificación de Comisiones

Para verificar que el cálculo es correcto, ejecuta en SQL:

```sql
SELECT 
    pg.name as pasarela,
    COUNT(r.id) as transacciones,
    SUM(CAST(r.amount AS DECIMAL)) as volumen,
    pg.commission_percentage as porcentaje,
    pg.commission_fixed as fijo,
    -- Cálculo de comisión
    CASE 
        WHEN pg.commission_type = 'percentage' THEN 
            SUM(CAST(r.amount AS DECIMAL) * pg.commission_percentage / 100)
        WHEN pg.commission_type = 'mixed' THEN 
            SUM(CAST(r.amount AS DECIMAL) * pg.commission_percentage / 100) + 
            (COUNT(r.id) * pg.commission_fixed)
        ELSE 0
    END as comisiones_calculadas
FROM payment_gateways pg
LEFT JOIN receipts r ON r.gateway_name = pg.name AND r.status = 'paid'
WHERE pg.status = 'active'
GROUP BY pg.id, pg.name, pg.commission_type, pg.commission_percentage, pg.commission_fixed;
```

---

## 🎯 Mejoras Implementadas en el Código

### FinancialModule.tsx
✅ Manejo robusto de error cuando logo_base64 no existe
✅ Mensaje claro al usuario sobre qué script ejecutar
✅ Intento de guardar sin logo si la columna no existe
✅ Logging mejorado para debugging

### ClientCheckout.tsx
✅ Usa nombres reales de pasarelas desde helper
✅ Los nuevos receipts usarán nombres correctos automáticamente

---

## ⚠️ IMPORTANTE

**Todos los receipts FUTUROS** ya usarán los nombres correctos de las pasarelas gracias a las correcciones en `ClientCheckout.tsx`.

**Los receipts EXISTENTES** necesitan ser actualizados manualmente con el script SQL para que aparezcan en las estadísticas.

---

## 🆘 Si Algo Falla

### Error: "Column logo_base64 does not exist"
**Solución:** Ejecuta el script del Paso 1

### Error: "Comisiones siguen en 0"
**Solución:** 
1. Verifica que ejecutaste el script de actualización de receipts (Paso 2)
2. Verifica nombres con: `SELECT DISTINCT gateway_name FROM receipts;`
3. Compara con: `SELECT name FROM payment_gateways WHERE status = 'active';`
4. Deben coincidir exactamente (case-sensitive)

### Error: "Cannot update receipts"
**Solución:** Usa el service role key de Supabase en SQL Editor

---

## 📋 Archivos de Referencia

- `/app/sql/fix-commissions-system.sql` - Script completo automatizado
- `/app/sql/add-logo-column-payment-gateways.sql` - Solo columna logo
- `/app/CORRECCION-COMISIONES-PLAN.md` - Plan técnico detallado

---

**Fecha:** $(date)
**Estado:** Scripts listos para ejecutar
**Acción requerida:** Ejecutar scripts SQL en Supabase
