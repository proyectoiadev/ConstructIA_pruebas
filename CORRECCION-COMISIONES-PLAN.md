# 🔧 PLAN DE CORRECCIÓN - SISTEMA DE COMISIONES Y PASARELAS

## 🐛 Problemas Identificados

### 1. ❌ Logo de Pasarelas No Se Guarda
**Problema:** El modal de edición permite subir logos pero `handleSaveCommission` no los guarda en la BD.
**Impacto:** Las imágenes de pasarelas no persisten después de subirlas.
**Estado:** ✅ CORREGIDO

### 2. ❌ Comisiones Aparecen en 0
**Problema:** Los receipts usan `gateway_name` hardcodeado ('Stripe', 'SEPA') que no coincide con los nombres reales de las pasarelas configuradas.
**Ejemplo:**
- Pasarela configurada: "ConstructIA Billing", "Stripe Principal"
- Receipt guardado con: "Stripe", "SEPA"
- Resultado: `filter(r => r.gateway_name === gateway.name)` devuelve 0 matches

**Impacto:** Las estadísticas de comisiones muestran 0 porque no encuentran matches.

### 3. ❌ Logos No Se Muestran en Checkout ni Compra de Tokens
**Problema:** El checkout y la compra de tokens no muestran las imágenes de las pasarelas.
**Impacto:** Pobre UX, falta de profesionalismo visual.

---

## 📋 Archivos Afectados

1. `/app/src/components/admin/FinancialModule.tsx` ✅ Logo guardado
2. `/app/src/components/auth/ClientCheckout.tsx` ⚠️ Necesita corrección
3. `/app/src/components/client/StorageTokensPurchase.tsx` ⚠️ Necesita corrección
4. `/app/src/lib/client-auth-service.ts` ⚠️ Necesita corrección
5. `/app/src/lib/recurring-receipts-service.ts` ⚠️ Necesita corrección
6. `/app/src/lib/storage-tokens-service.ts` ⚠️ Necesita corrección

---

## 🎯 Solución Propuesta

### Fase 1: Sistema de Mapeo de Pasarelas ✅

**Crear helper para mapear tipos de pasarela a instancias configuradas:**

```typescript
// En /app/src/lib/gateway-helper.ts
export const getActiveGatewayByType = async (type: 'stripe' | 'sepa' | 'paypal' | 'bizum') => {
  const gateways = await getAllPaymentGateways();
  const activeGateway = gateways.find(g => 
    g.type.toLowerCase() === type.toLowerCase() && 
    g.status === 'active'
  );
  return activeGateway || null;
};

export const getGatewayNameByType = async (type: string): Promise<string> => {
  const gateway = await getActiveGatewayByType(type as any);
  return gateway?.name || type;
};
```

### Fase 2: Corrección de Creación de Receipts

**Modificar todos los lugares donde se crea un receipt:**

#### ClientCheckout.tsx:
```typescript
// ANTES:
gateway_name: 'Stripe'

// DESPUÉS:
const stripeGateway = await getActiveGatewayByType('stripe');
gateway_name: stripeGateway?.name || 'Stripe'
```

#### StorageTokensPurchase.tsx:
```typescript
// Similar al checkout, usar el helper para obtener nombre real
```

#### recurring-receipts-service.ts:
```typescript
// Actualizar para usar nombres reales de pasarelas
```

### Fase 3: Mostrar Logos en UI

#### ClientCheckout.tsx:
**Agregar visualización de logos de pasarelas:**
```tsx
{/* Stripe Payment */}
<div className="flex items-center space-x-3">
  {stripeGateway?.logo_base64 && (
    <img 
      src={stripeGateway.logo_base64} 
      alt="Stripe" 
      className="w-12 h-12 object-contain"
    />
  )}
  <div>
    <h3>Pago con Tarjeta</h3>
    <p className="text-sm text-gray-500">{stripeGateway?.name}</p>
  </div>
</div>

{/* SEPA Payment */}
<div className="flex items-center space-x-3">
  {sepaGateway?.logo_base64 && (
    <img 
      src={sepaGateway.logo_base64} 
      alt="SEPA" 
      className="w-12 h-12 object-contain"
    />
  )}
  <div>
    <h3>Domiciliación SEPA</h3>
    <p className="text-sm text-gray-500">{sepaGateway?.name}</p>
  </div>
</div>
```

#### StorageTokensPurchase.tsx:
**Similar al checkout, mostrar logos de pasarelas disponibles**

---

## 🔄 Flujo de Corrección

### Step 1: Crear Helper de Pasarelas ✅
- Archivo: `/app/src/lib/gateway-helper.ts`
- Funciones: `getActiveGatewayByType`, `getGatewayNameByType`, `getAllActiveGateways`

### Step 2: Actualizar ClientCheckout.tsx
- Importar helpers
- Cargar pasarelas al inicio
- Mostrar logos en UI
- Usar nombres reales en receipts

### Step 3: Actualizar StorageTokensPurchase.tsx
- Similar a ClientCheckout
- Mostrar logos en selección de pago
- Usar nombres reales en receipts

### Step 4: Actualizar Servicios Backend
- `client-auth-service.ts`: Usar gateway real en registro
- `recurring-receipts-service.ts`: Usar gateway real en recibos mensuales
- `storage-tokens-service.ts`: Ya correcto si usa el helper

### Step 5: Verificación y Testing
- Verificar que las comisiones se calculen correctamente
- Verificar que los logos se muestren en todos los lugares
- Verificar que los receipts nuevos usen nombres correctos

---

## ✅ Checklist de Implementación

- [x] **Fase 1:** Corrección de guardado de logo en FinancialModule
- [ ] **Fase 2:** Crear helper de pasarelas (gateway-helper.ts)
- [ ] **Fase 3:** Actualizar ClientCheckout.tsx (UI + receipts)
- [ ] **Fase 4:** Actualizar StorageTokensPurchase.tsx (UI + receipts)
- [ ] **Fase 5:** Actualizar client-auth-service.ts
- [ ] **Fase 6:** Actualizar recurring-receipts-service.ts
- [ ] **Fase 7:** Actualizar storage-tokens-service.ts
- [ ] **Fase 8:** Testing completo de comisiones
- [ ] **Fase 9:** Verificar visualización de logos

---

## 📊 Resultado Esperado

**Después de la corrección:**

1. ✅ Los logos de pasarelas se guardan correctamente
2. ✅ Los logos se muestran en:
   - Módulo financiero del admin
   - Checkout de registro
   - Compra de storage tokens
3. ✅ Las comisiones se calculan correctamente porque los receipts usan nombres reales
4. ✅ Las estadísticas muestran valores reales (no 0)
5. ✅ Coherencia en todo el sistema

---

**Fecha:** $(date)
**Estado:** EN PROGRESO - Fase 1 completada
**Próximo paso:** Crear gateway-helper.ts
