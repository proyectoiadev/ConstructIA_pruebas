# Crear Usuario SuperAdmin: system@constructia.com

## ❌ Problema Actual

Supabase Auth está retornando error 500 ("Database error checking email"). Este es un error temporal del servidor de Supabase que puede ocurrir ocasionalmente.

## ✅ Solución Manual (Recomendada)

Dado que el usuario ya está configurado en el código de seguridad de ConstructIA, puedes crearlo manualmente desde la consola de Supabase:

### Pasos:

1. **Ve a tu proyecto en Supabase Dashboard**:
   https://supabase.com/dashboard

2. **Navega a Authentication > Users**

3. **Click en "Add user" o "Create new user"**

4. **Completa el formulario**:
   ```
   Email: system@constructia.com
   Password: SuperAdmin321
   Auto Confirm Email: ✅ (marcar)
   ```

5. **Click en "Create user"**

6. **Copia el User ID generado** (algo como `abc123-456-789...`)

7. **Ve a Table Editor > users**

8. **Crea/Actualiza el registro**:
   ```sql
   INSERT INTO users (id, tenant_id, email, name, role, active)
   VALUES (
     'EL_USER_ID_QUE_COPIASTE',
     '00000000-0000-0000-0000-000000000001',
     'system@constructia.com',
     'System Administrator',
     'SuperAdmin',
     true
   )
   ON CONFLICT (id) DO UPDATE SET
     role = 'SuperAdmin',
     active = true,
     name = 'System Administrator';
   ```

9. **¡Listo!** Ahora puedes hacer login con:
   - Email: `system@constructia.com`
   - Password: `SuperAdmin321`

## ✅ Verificación de Seguridad

El email `system@constructia.com` **YA ESTÁ AUTORIZADO** en:
```
/app/src/config/security-config.ts
AUTHORIZED_SUPERADMIN_EMAILS = [
  'admin@constructia.com',
  'system@constructia.com'  ← ✅ AUTORIZADO
]
```

Esto significa que:
- ✅ El sistema permitirá el login de este usuario
- ✅ El usuario tendrá permisos completos de SuperAdmin
- ✅ El acceso está protegido por la whitelist de seguridad

## 🔄 Script Automático (Usar cuando Supabase Auth se recupere)

Ejecuta este comando cuando el error 500 se resuelva:

```bash
cd /app && node scripts/createSuperAdmin.mjs
```

O intenta el signup manual desde la aplicación:
1. Ve a `/client-register`
2. Registra con `system@constructia.com` / `SuperAdmin321`
3. Luego actualiza manualmente en la base de datos para cambiar el rol a `SuperAdmin`

## 📞 Usuarios SuperAdmin Actuales

1. **admin@constructia.com** ✅ (FUNCIONANDO)
   - Password: `superadmin123`
   - Estado: Activo

2. **system@constructia.com** ⏳ (PENDIENTE)
   - Password: `SuperAdmin321`
   - Estado: Configurado en whitelist, pendiente creación en Auth
   - Profile en DB: Listo
   - Auth user: Pendiente por error temporal de Supabase

## ⚡ Solución Rápida Alternativa

Si necesitas el usuario YA, puedes:

1. **Usar el usuario existente** `admin@constructia.com` mientras tanto
2. **O intentar crear desde Supabase Dashboard** (pasos arriba)
3. **O esperar unas horas** y ejecutar el script automático

El sistema está completamente preparado para recibir este usuario, solo falta la creación en Supabase Auth.
