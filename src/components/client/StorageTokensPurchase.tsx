import React, { useState, useEffect } from 'react';
import { 
  Database, 
  ShoppingCart, 
  CheckCircle, 
  AlertCircle,
  CreditCard,
  Building2,
  TrendingUp,
  Zap,
  Info,
  RefreshCw,
  X
} from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import { StorageTokensService } from '../../lib/storage-tokens-service';
import { useModal } from '../../hooks/useModal';
import ConfirmModal from '../common/ConfirmModal';

export default function StorageTokensPurchase() {
  const { user } = useAuth();
  const { modalConfig, showAlert, showConfirm, closeModal } = useModal();
  const [loading, setLoading] = useState(true);
  const [storageInfo, setStorageInfo] = useState<any>(null);
  const [purchasedTokens, setPurchasedTokens] = useState<any[]>([]);
  const [purchasing, setPurchasing] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedToken, setSelectedToken] = useState<any>(null);

  useEffect(() => {
    loadStorageInfo();
  }, [user?.id]);

  const loadStorageInfo = async () => {
    try {
      setLoading(true);
      
      if (!user?.id || !user?.tenant_id) {
        console.log('⚠️ No user info available');
        return;
      }

      // Get storage info
      const info = await StorageTokensService.getClientStorageInfo(user.id, user.tenant_id);
      setStorageInfo(info);

      console.log('✅ Storage info loaded:', info);
    } catch (error) {
      console.error('Error loading storage info:', error);
      showAlert(
        'No se pudo cargar la información de almacenamiento.',
        'Error de Carga',
        'danger',
        '❌'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePurchaseToken = (token: any) => {
    setSelectedToken(token);
    
    showConfirm(
      `¿Desea comprar ${token.name} (${token.size_gb}GB) por €${token.price}?\n\nEl almacenamiento se agregará inmediatamente a su cuenta.`,
      () => {
        setShowCheckoutModal(true);
      },
      'Confirmar Compra de Token',
      'info',
      '💾',
      [
        `📦 Almacenamiento: +${token.size_gb}GB`,
        `💰 Precio: €${token.price} + IVA (21%)`,
        `📊 Total: €${(token.price * 1.21).toFixed(2)}`,
        '✅ Activación inmediata',
        '🔄 Pago único, no recurrente'
      ]
    );
  };

  const processPurchase = async (paymentMethod: 'stripe' | 'sepa') => {
    if (!selectedToken || !user?.id || !user?.tenant_id) return;

    try {
      setPurchasing(true);
      console.log(`💳 Processing ${paymentMethod} payment for token...`);

      const result = await StorageTokensService.purchaseStorageToken(
        user.id,
        user.tenant_id,
        selectedToken.id,
        paymentMethod,
        {
          timestamp: new Date().toISOString(),
          user_id: user.id
        }
      );

      if (result.success) {
        showAlert(
          `Token de ${selectedToken.size_gb}GB comprado exitosamente.\n\nNúmero de recibo: ${result.receipt_number}\n\nEl almacenamiento está disponible de inmediato.`,
          '✅ Compra Exitosa',
          'success',
          '🎉'
        );
        
        setShowCheckoutModal(false);
        await loadStorageInfo();
      } else {
        showAlert(
          result.error || 'No se pudo completar la compra.',
          'Error en la Compra',
          'danger',
          '❌'
        );
      }
    } catch (error) {
      console.error('Error purchasing token:', error);
      showAlert(
        'Ocurrió un error al procesar la compra.',
        'Error',
        'danger',
        '❌'
      );
    } finally {
      setPurchasing(false);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Storage Status */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Database className="w-5 h-5 text-blue-600" />
          Estado de Almacenamiento
        </h3>

        {storageInfo && (
          <>
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Usado: {formatBytes(storageInfo.used)}</span>
                <span className="text-gray-600">Límite: {formatBytes(storageInfo.limit)}</span>
              </div>
              
              {/* Progress Bar */}
              <div className="w-full h-4 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${
                    storageInfo.percentage > 90 ? 'bg-red-500' :
                    storageInfo.percentage > 75 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(storageInfo.percentage, 100)}%` }}
                />
              </div>
              
              <div className="flex justify-between items-center mt-2">
                <span className={`text-sm font-semibold ${
                  storageInfo.percentage > 90 ? 'text-red-600' :
                  storageInfo.percentage > 75 ? 'text-yellow-600' :
                  'text-green-600'
                }`}>
                  {storageInfo.percentage.toFixed(1)}% utilizado
                </span>
                <span className="text-sm text-gray-500">
                  Disponible: {formatBytes(storageInfo.available)}
                </span>
              </div>
            </div>

            {/* Plan Info */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-xs text-gray-600">Plan Actual</p>
                <p className="text-sm font-bold text-gray-900">{storageInfo.plan}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600">Tokens Comprados</p>
                <p className="text-sm font-bold text-purple-600">{storageInfo.tokens_purchased}GB</p>
              </div>
            </div>

            {/* Alert if storage is low */}
            {storageInfo.percentage > 75 && (
              <div className={`mt-4 p-4 rounded-lg border ${
                storageInfo.percentage > 90 
                  ? 'bg-red-50 border-red-500' 
                  : 'bg-yellow-50 border-yellow-500'
              }`}>
                <div className="flex items-start">
                  <AlertCircle className={`w-5 h-5 mr-2 flex-shrink-0 mt-0.5 ${
                    storageInfo.percentage > 90 ? 'text-red-600' : 'text-yellow-600'
                  }`} />
                  <div>
                    <p className={`font-semibold ${
                      storageInfo.percentage > 90 ? 'text-red-900' : 'text-yellow-900'
                    }`}>
                      {storageInfo.percentage > 90 ? '⚠️ Almacenamiento Crítico' : '⚠️ Almacenamiento Bajo'}
                    </p>
                    <p className={`text-sm ${
                      storageInfo.percentage > 90 ? 'text-red-700' : 'text-yellow-700'
                    }`}>
                      {storageInfo.percentage > 90 
                        ? 'Has superado el 90% de tu límite. Compra tokens para evitar interrupciones.'
                        : 'Te estás acercando al límite. Considera comprar tokens adicionales.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Available Tokens */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-purple-600" />
          Tokens de Almacenamiento Disponibles
        </h3>

        <p className="text-sm text-gray-600 mb-6">
          Amplía tu capacidad de almacenamiento con una compra única. Los tokens se suman permanentemente a tu plan.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {StorageTokensService.STORAGE_TOKENS.map(token => (
            <div 
              key={token.id}
              className="border-2 border-gray-200 rounded-xl p-6 hover:border-purple-500 hover:shadow-lg transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <Database className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900">{token.name}</h4>
                    <p className="text-sm text-gray-600">+{token.size_gb}GB</p>
                  </div>
                </div>
                {token.size_gb === 8 && (
                  <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full font-semibold">
                    Mejor Valor
                  </span>
                )}
              </div>

              <div className="mb-4">
                <div className="text-3xl font-bold text-gray-900 mb-1">
                  €{token.price}
                </div>
                <p className="text-xs text-gray-500">+ IVA (21%) = €{(token.price * 1.21).toFixed(2)}</p>
                <p className="text-xs text-gray-500 mt-1">*Pago único, no recurrente</p>
              </div>

              <ul className="space-y-2 mb-4">
                <li className="flex items-start text-sm text-gray-700">
                  <CheckCircle className="w-4 h-4 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                  <span>Se suma a tu plan actual</span>
                </li>
                <li className="flex items-start text-sm text-gray-700">
                  <CheckCircle className="w-4 h-4 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                  <span>Activación inmediata</span>
                </li>
                <li className="flex items-start text-sm text-gray-700">
                  <CheckCircle className="w-4 h-4 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                  <span>Sin caducidad</span>
                </li>
              </ul>

              <button
                onClick={() => handlePurchaseToken(token)}
                disabled={purchasing}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors disabled:opacity-50"
              >
                Comprar Token
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Checkout Modal */}
      {showCheckoutModal && selectedToken && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white px-6 py-5 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                    <ShoppingCart className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Checkout</h3>
                    <p className="text-sm text-purple-100">Compra de Token de Almacenamiento</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCheckoutModal(false)}
                  className="text-white hover:bg-white hover:bg-opacity-20 p-1 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              {/* Purchase Summary */}
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6">
                <h4 className="font-semibold text-purple-900 mb-3">Resumen de Compra</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-700">Producto:</span>
                    <span className="font-semibold text-gray-900">{selectedToken.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-700">Almacenamiento:</span>
                    <span className="font-semibold text-purple-600">+{selectedToken.size_gb}GB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-700">Base:</span>
                    <span className="text-gray-900">€{selectedToken.price}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-700">IVA (21%):</span>
                    <span className="text-gray-900">€{(selectedToken.price * 0.21).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-purple-300">
                    <span className="font-bold text-gray-900">Total:</span>
                    <span className="font-bold text-purple-600 text-lg">€{(selectedToken.price * 1.21).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Payment Methods */}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-900 mb-3">Método de Pago</h4>
                <div className="space-y-3">
                  <button
                    onClick={() => processPurchase('stripe')}
                    disabled={purchasing}
                    className="w-full flex items-center justify-between p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-blue-600" />
                      <div className="text-left">
                        <p className="font-semibold text-gray-900">Tarjeta de Crédito/Débito</p>
                        <p className="text-xs text-gray-600">Pago inmediato con Stripe</p>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-blue-600" />
                  </button>

                  <button
                    onClick={() => processPurchase('sepa')}
                    disabled={purchasing}
                    className="w-full flex items-center justify-between p-4 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="w-5 h-5 text-green-600" />
                      <div className="text-left">
                        <p className="font-semibold text-gray-900">Domiciliación SEPA</p>
                        <p className="text-xs text-gray-600">Mandato específico para esta compra</p>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </button>
                </div>
              </div>

              {/* Info Notice */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <Info className="w-5 h-5 text-blue-600 mr-2 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-semibold mb-1">Información Importante</p>
                    <ul className="space-y-1 text-xs">
                      <li>• El almacenamiento se activa inmediatamente tras el pago</li>
                      <li>• Los tokens no caducan y se suman a tu plan</li>
                      <li>• Si pagas con SEPA, se creará un mandato separado solo para esta compra</li>
                      <li>• Recibirás un recibo detallado por email</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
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
    </div>
  );
}
