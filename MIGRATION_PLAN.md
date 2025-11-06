# Plan de Migración de Modales Nativos del Navegador a Modales de Constructia

## Archivos Identificados (13 archivos)

### Con alert() y confirm()
1. ✅ components/admin/ClientsManagement.tsx - 20 alert() + 3 confirm()
2. ✅ components/admin/FinancialReport.tsx - 5 alert() + 1 confirm()
3. ✅ components/admin/PaymentGatewayManager.tsx - 5 alert() + 1 confirm()
4. ✅ components/auth/ClientCheckout.tsx - 6 alert() + 1 confirm()
5. ✅ components/client/DocumentUpload.tsx - 4 alert() + 1 confirm()
6. ✅ components/client/Subscription.tsx - 8 alert() + 1 confirm()

### Con alert() solamente
7. ✅ components/admin/ClientReport.tsx - 2 alert()
8. ✅ components/admin/FinancialModule.tsx - 5 alert()
9. ✅ components/admin/ManualManagement.tsx - 10 alert()
10. ✅ components/admin/SupabaseDiagnostics.tsx - 3 alert()
11. ✅ components/client/CheckoutModal.tsx - 10 alert()
12. ✅ components/client/ObraliaCredentialsModal.tsx - ? alert()
13. ✅ components/client/Projects.tsx - ? alert()

## Patrón de Migración

### Paso 1: Añadir imports
```typescript
import { useModal } from '../../hooks/useModal';
import ConfirmModal from '../common/ConfirmModal';
```

### Paso 2: Añadir hook
```typescript
const { modalConfig, showAlert, showConfirm, closeModal } = useModal();
```

### Paso 3: Reemplazar alert()
```typescript
// ANTES
alert('Mensaje');

// DESPUÉS
await showAlert('Mensaje', 'success');
```

### Paso 4: Reemplazar confirm()
```typescript
// ANTES
if (confirm('¿Seguro?')) { /* acción */ }

// DESPUÉS
const confirmed = await showConfirm('¿Seguro?', 'warning', 'Confirmar', '⚠️');
if (confirmed) { /* acción */ }
```

### Paso 5: Añadir modal al JSX
```typescript
<ConfirmModal
  isOpen={modalConfig.isOpen}
  onClose={closeModal}
  onConfirm={modalConfig.onConfirm}
  onCancel={modalConfig.onCancel}
  title={modalConfig.title}
  message={modalConfig.message}
  type={modalConfig.type}
  emoji={modalConfig.emoji}
  details={modalConfig.details}
  confirmText={modalConfig.confirmText}
  cancelText={modalConfig.cancelText}
/>
```

## Prioridad de Migración

1. Componentes de cliente (mayor impacto para usuarios finales)
2. Componentes de admin (uso interno)
3. Componentes de auth (menos frecuentes)

Total estimado: ~120 reemplazos en 13 archivos
