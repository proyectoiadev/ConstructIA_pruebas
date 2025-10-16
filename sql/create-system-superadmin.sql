-- Script SQL para crear SuperAdmin: system@constructia.com
-- Ejecutar en Supabase SQL Editor

-- PASO 1: Verificar que el tenant existe
INSERT INTO tenants (id, name, status, created_at)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Sistema ConstructIA',
  'active',
  NOW()
)
ON CONFLICT (id) DO NOTHING;

-- PASO 2: Crear el usuario en la tabla users
-- Nota: El user_id debe ser el mismo que se cree en auth.users
-- Por eso primero creamos en la consola de Auth y luego ejecutamos esto

-- TEMPORAL: Crear con UUID fijo para facilitar
INSERT INTO users (id, tenant_id, email, name, role, active, created_at, updated_at)
VALUES (
  '30000000-0000-0000-0000-000000000003', -- UUID temporal
  '00000000-0000-0000-0000-000000000001',
  'system@constructia.com',
  'System Administrator',
  'SuperAdmin',
  true,
  NOW(),
  NOW()
)
ON CONFLICT (id) DO UPDATE SET
  role = 'SuperAdmin',
  active = true,
  name = 'System Administrator',
  updated_at = NOW();

-- PASO 3: Verificar que se creó
SELECT id, email, name, role, active, tenant_id
FROM users
WHERE email = 'system@constructia.com';

-- ============================================
-- INSTRUCCIONES PARA CREAR EN SUPABASE AUTH
-- ============================================
-- 
-- Luego ve a Authentication > Users en Supabase Dashboard:
-- 
-- 1. Click "Add user"
-- 2. Email: system@constructia.com
-- 3. Password: SuperAdmin321
-- 4. Auto Confirm: ✅
-- 5. Click "Create user"
-- 6. Copia el User ID generado
-- 
-- 7. Ejecuta esto para actualizar el ID:
-- 
-- UPDATE users 
-- SET id = 'EL_USER_ID_QUE_COPIASTE_DE_AUTH'
-- WHERE email = 'system@constructia.com';
-- 
-- ============================================

-- Resultado esperado:
-- ✅ Usuario creado en users table
-- ✅ Usuario creado en auth.users (manual)
-- ✅ Ambos con el mismo ID
-- ✅ Login funcional con system@constructia.com / SuperAdmin321
