# 📋 GUÍA DE EJECUCIÓN - SCRIPTS SQL DE OPTIMIZACIÓN

## ⚠️ IMPORTANTE: Orden de Ejecución

Los scripts deben ejecutarse en este orden específico:

### 1️⃣ **create-storage-tokens-table.sql**
✅ **Estado:** Ya ejecutado por el usuario
- Crea la tabla `storage_token_purchases`
- Configura índices, RLS policies y comentarios

---

### 2️⃣ **01-optimize-database-indexes.sql** ⭐ EJECUTAR AHORA
**Ubicación:** `/app/sql/01-optimize-database-indexes.sql`

**Qué hace:**
- Crea índices optimizados para todas las tablas críticas
- Mejora rendimiento de queries en 10-100x
- No incluye comandos VACUUM (esos están en el siguiente script)

**Cómo ejecutar:**
1. Abre Supabase SQL Editor
2. Copia y pega TODO el contenido del archivo
3. Presiona "Run" o "Ejecutar"
4. ✅ Verás un mensaje: "✅ Índices creados exitosamente"

**Tiempo estimado:** 1-2 minutos

---

### 3️⃣ **02-vacuum-analyze.sql** ⭐ EJECUTAR DESPUÉS
**Ubicación:** `/app/sql/02-vacuum-analyze.sql`

**Qué hace:**
- Actualiza estadísticas de la base de datos
- Recupera espacio de almacenamiento
- Optimiza el query planner de PostgreSQL

**⚠️ ADVERTENCIA - MÉTODO ESPECIAL DE EJECUCIÓN:**

**NO** ejecutes todo el archivo de una vez. Debes ejecutar **cada comando individualmente**.

**Método correcto:**

**Opción A - Copiar y pegar línea por línea:**
1. Copia `VACUUM ANALYZE tenants;`
2. Pégalo en SQL Editor
3. Presiona Run
4. Espera a que termine
5. Repite con la siguiente línea: `VACUUM ANALYZE users;`
6. Y así sucesivamente...

**Opción B - Ejecutar desde terminal (más rápido):**
Si tienes acceso a `psql` o terminal de Supabase:
```bash
psql -h [tu-host] -U postgres -d postgres -c "VACUUM ANALYZE tenants;"
psql -h [tu-host] -U postgres -d postgres -c "VACUUM ANALYZE users;"
# ... y así con cada tabla
```

**Tiempo estimado:** 5-10 minutos (depende del tamaño de las tablas)

---

### 4️⃣ **create-optimized-views.sql** ⭐ EJECUTAR AL FINAL
**Ubicación:** `/app/sql/create-optimized-views.sql`

**Qué hace:**
- Crea vistas SQL pre-calculadas para dashboards
- Mejora rendimiento de estadísticas agregadas
- Optimiza `getAllClients()` y otros endpoints

**Cómo ejecutar:**
1. Abre Supabase SQL Editor
2. Copia y pega TODO el contenido
3. Presiona "Run"
4. ✅ Verás: "Vistas de optimización creadas exitosamente"

**Tiempo estimado:** 30 segundos

---

## 🎯 Resumen de Impacto

Después de ejecutar estos 4 scripts:

✅ **Índices optimizados** en todas las tablas críticas
✅ **Queries 10-100x más rápidas** en tablas grandes
✅ **Búsquedas instantáneas** de documentos y clientes
✅ **Dashboards sin lag** para administradores
✅ **Estadísticas actualizadas** para mejor query planning
✅ **Vistas pre-calculadas** para reportes complejos

---

## 🐛 Solución de Problemas

### Error: "VACUUM cannot run inside a transaction block"
**Solución:** Ejecuta cada comando `VACUUM ANALYZE` individualmente (uno por uno), no todo junto.

### Error: "relation does not exist"
**Solución:** Verifica que la tabla existe en tu base de datos. Algunas tablas pueden tener nombres diferentes.

### Error: "permission denied"
**Solución:** Asegúrate de estar conectado como usuario `postgres` o con permisos de superusuario.

### El script tarda mucho
**Normal:** `VACUUM ANALYZE` puede tardar varios minutos en tablas con millones de registros.

---

## 📊 Verificación Post-Ejecución

Después de ejecutar todos los scripts, verifica que todo funciona:

```sql
-- Ver todos los índices creados
SELECT tablename, indexname 
FROM pg_indexes 
WHERE schemaname = 'public' 
ORDER BY tablename;

-- Ver todas las vistas creadas
SELECT table_name 
FROM information_schema.views 
WHERE table_schema = 'public';

-- Estadísticas de una tabla específica
SELECT * FROM pg_stat_user_tables WHERE relname = 'documentos';
```

---

## ✅ Checklist de Ejecución

- [ ] Script 1: `create-storage-tokens-table.sql` (Ya ejecutado ✅)
- [ ] Script 2: `01-optimize-database-indexes.sql` (Ejecutar TODO junto)
- [ ] Script 3: `02-vacuum-analyze.sql` (Ejecutar LÍNEA POR LÍNEA)
- [ ] Script 4: `create-optimized-views.sql` (Ejecutar TODO junto)
- [ ] Verificación: Revisar índices y vistas creadas
- [ ] Testing: Probar funcionalidad de storage tokens

---

**Última actualización:** $(date)
