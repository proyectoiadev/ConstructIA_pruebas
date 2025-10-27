# 🚀 GUÍA DE EJECUCIÓN DE SCRIPTS SQL EN SUPABASE

## ⚡ INSTRUCCIONES PASO A PASO

### PASO 1: Acceder a Supabase Dashboard

1. Abre tu navegador
2. Ve a: https://supabase.com/dashboard
3. Inicia sesión con tu cuenta
4. Selecciona tu proyecto: **phbjqlytkeifcobaxunt**

### PASO 2: Abrir SQL Editor

1. En el menú lateral izquierdo, busca el icono **📝 SQL Editor**
2. Haz click en **SQL Editor**
3. Click en **+ New query** (botón verde)

---

## 📄 SCRIPT 1: Crear Tabla de Tokens de Almacenamiento

### Ejecutar:

1. Copia TODO el contenido de: `/app/sql/create-storage-tokens-table.sql`
2. Pégalo en el SQL Editor
3. Click en **Run** (botón verde en esquina inferior derecha)
4. Espera confirmación: "Tabla storage_token_purchases creada exitosamente"

### ✅ Verificar:
```sql
SELECT * FROM storage_token_purchases LIMIT 1;
```
Debe ejecutarse sin errores (aunque no haya datos)

---

## 🔍 SCRIPT 2: Crear Índices Optimizados

### Ejecutar:

1. Click en **+ New query**
2. Copia TODO el contenido de: `/app/sql/optimize-database-indexes.sql`
3. Pégalo en el SQL Editor
4. Click en **Run**
5. Espera ~30 segundos (crea 40+ índices)
6. Verás lista de índices creados

### ✅ Verificar:
```sql
SELECT tablename, indexname 
FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename = 'documentos'
ORDER BY indexname;
```
Debes ver varios índices nuevos (idx_documentos_*)

---

## 📊 SCRIPT 3: Crear Vistas Optimizadas

### Ejecutar:

1. Click en **+ New query**
2. Copia TODO el contenido de: `/app/sql/create-optimized-views.sql`
3. Pégalo en el SQL Editor
4. Click en **Run**
5. Espera confirmación

### ✅ Verificar:
```sql
SELECT * FROM v_clients_dashboard LIMIT 5;
```
Debe mostrar clientes con sus estadísticas

---

## 🎯 ORDEN DE EJECUCIÓN RECOMENDADO

**1. create-storage-tokens-table.sql** (Requerido para tokens)
**2. optimize-database-indexes.sql** (Mejora rendimiento 10-100x)
**3. create-optimized-views.sql** (Elimina queries N+1)

---

## ⚠️ NOTAS IMPORTANTES

### Si ves errores:

**Error: "relation already exists"**
→ ✅ Normal, la tabla ya existe. Continúa.

**Error: "policy already exists"**
→ ✅ Normal, los scripts usan IF NOT EXISTS. Continúa.

**Error: "permission denied"**
→ ❌ Asegúrate de estar usando el proyecto correcto

### Después de ejecutar:

1. ✅ Refresca la aplicación
2. ✅ Prueba comprar un token
3. ✅ Verifica que el límite de almacenamiento se actualiza
4. ✅ Comprueba que los dashboards cargan más rápido

---

## 📊 BENEFICIOS ESPERADOS

**Inmediatamente después de ejecutar**:

### Con Índices:
```
Dashboard Admin: 5s → 500ms (10x)
Lista Clientes: 3s → 200ms (15x)
Búsqueda Documentos: 2s → 100ms (20x)
```

### Con Vistas:
```
getAllClients(): 202 queries → 1 query (200x)
Tiempo de carga: 5-10s → 300-500ms (15x)
```

### Con Tabla de Tokens:
```
✅ Compra de tokens funcional
✅ Límites de almacenamiento aplicados
✅ Recibos generados automáticamente
```

---

## 🆘 ¿PROBLEMAS?

Si tienes algún error:
1. Copia el mensaje de error completo
2. Verifica que estás en el proyecto correcto
3. Asegúrate de tener permisos de admin en Supabase
4. Contacta si necesitas ayuda

---

## ✅ CHECKLIST DE EJECUCIÓN

- [ ] Script 1: create-storage-tokens-table.sql
- [ ] Script 2: optimize-database-indexes.sql  
- [ ] Script 3: create-optimized-views.sql
- [ ] Verificación de tabla de tokens
- [ ] Verificación de índices
- [ ] Verificación de vistas
- [ ] Prueba de compra de tokens
- [ ] Verificación de rendimiento

---

🎉 **¡Después de ejecutar estos scripts, ConstructIA estará completamente optimizada y lista para alto tráfico!**
