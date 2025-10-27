-- Script para verificar y agregar la columna logo_base64 si no existe
-- Ejecutar en Supabase SQL Editor

-- Verificar si la columna existe
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'payment_gateways' 
  AND column_name = 'logo_base64';

-- Si no existe, agregar la columna
-- (Descomenta y ejecuta si la query anterior no devuelve resultados)

/*
ALTER TABLE payment_gateways 
ADD COLUMN IF NOT EXISTS logo_base64 TEXT;

COMMENT ON COLUMN payment_gateways.logo_base64 IS 'Logo de la pasarela en formato base64';
*/

-- Verificar que se agregó correctamente
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'payment_gateways' 
ORDER BY ordinal_position;
