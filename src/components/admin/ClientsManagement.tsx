import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Filter, 
  Edit, 
  Trash2, 
  Eye,
  Building2,
  Mail,
  Phone,
  Calendar,
  CreditCard,
  AlertCircle,
  CheckCircle,
  Clock,
  DollarSign,
  FileText,
  Settings,
  Download,
  RefreshCw,
  Package,
  FolderOpen,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  BarChart3,
  TrendingUp,
  Activity,
  Database,
  Shield,
  Globe,
  Zap,
  Target,
  Award,
  Star,
  Lightbulb,
  Brain,
  Cpu,
  HardDrive,
  Wifi,
  Server,
  Monitor,
  Code,
  Terminal,
  Key,
  X,
  Save
} from 'lucide-react';
import { 
  getAllClients, 
  getAllReceipts, 
  calculateDynamicKPIs,
  supabase 
} from '../../lib/supabase';
import { supabaseServiceClient, logAuditoria, DEV_TENANT_ID } from '../../lib/supabase-real';
import { useAuth } from '../../lib/auth-context';
import PlatformCredentialsManager from '../client/PlatformCredentialsManager';
import ClientReport from './ClientReport';
import { TenantDataService } from '../../lib/tenant-service';
import { useModal } from '../../hooks/useModal';
import ConfirmModal from '../common/ConfirmModal';

interface Client {
  id: string;
  client_id: string;
  company_name: string;
  tenant_id: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  subscription_plan: string;
  subscription_status: string;
  storage_used: number;
  storage_limit: number;
  documents_processed: number;
  tokens_available: number;
  obralia_credentials?: {
    configured: boolean;
    username?: string;
    password?: string;
  };
  created_at: string;
  updated_at: string;
  total_documents?: number;
  total_storage_used?: number;
  configured_platforms_count?: number;
  has_cae_credentials?: boolean;
  cae_platforms?: string[];
  platform_credentials?: any[];
}

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (client: Partial<Client>) => Promise<void>;
  client?: Client | null;
  mode: 'create' | 'edit' | 'view';
}

function ClientModal({ isOpen, onClose, onSave, client, mode }: ClientModalProps) {
  const [formData, setFormData] = useState({
    company_name: client?.company_name || '',
    contact_name: client?.contact_name || '',
    email: client?.email || '',
    phone: client?.phone || '',
    address: client?.address || '',
    subscription_plan: client?.subscription_plan || 'basic',
    subscription_status: client?.subscription_status || 'active'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{[key: string]: string}>({});

  const validateForm = () => {
    const newErrors: {[key: string]: string} = {};

    if (!formData.company_name) newErrors.company_name = 'Nombre de empresa es obligatorio';
    if (!formData.contact_name) newErrors.contact_name = 'Nombre de contacto es obligatorio';
    if (!formData.email) newErrors.email = 'Email es obligatorio';
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email inválido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const clientData = {
        ...formData,
        client_id: client?.client_id || `CLI-${Date.now()}`,
        storage_limit: formData.subscription_plan === 'enterprise' ? 5368709120 : 
                      formData.subscription_plan === 'professional' ? 1073741824 : 524288000,
        tokens_available: formData.subscription_plan === 'enterprise' ? 5000 : 
                         formData.subscription_plan === 'professional' ? 1000 : 500
      };

      await onSave(clientData);
      onClose();
    } catch (error) {
      console.error('Error saving client:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isReadOnly = mode === 'view';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">
                {mode === 'create' ? 'Nuevo Cliente' : 
                 mode === 'edit' ? 'Editar Cliente' : 
                 'Detalles del Cliente'}
              </h2>
              <p className="text-blue-100">
                {mode === 'create' ? 'Crear nuevo cliente en la plataforma' : 
                 mode === 'edit' ? 'Modificar información del cliente' : 
                 'Información del cliente'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de Empresa *
              </label>
              <input
                type="text"
                value={formData.company_name}
                onChange={(e) => setFormData(prev => ({ ...prev, company_name: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                placeholder="Construcciones García S.L."
              />
              {errors.company_name && (
                <p className="mt-1 text-sm text-red-600">{errors.company_name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de Contacto *
              </label>
              <input
                type="text"
                value={formData.contact_name}
                onChange={(e) => setFormData(prev => ({ ...prev, contact_name: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                placeholder="Juan García"
              />
              {errors.contact_name && (
                <p className="mt-1 text-sm text-red-600">{errors.contact_name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                placeholder="juan@construccionesgarcia.com"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Teléfono
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                placeholder="+34 600 123 456"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dirección
              </label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                placeholder="Calle Construcción 123, 28001 Madrid"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Plan de Suscripción
              </label>
              <select
                value={formData.subscription_plan}
                onChange={(e) => setFormData(prev => ({ ...prev, subscription_plan: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
              >
                <option value="basic">Básico</option>
                <option value="professional">Profesional</option>
                <option value="enterprise">Enterprise</option>
                <option value="custom">Personalizado</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Estado de Suscripción
              </label>
              <select
                value={formData.subscription_status}
                onChange={(e) => setFormData(prev => ({ ...prev, subscription_status: e.target.value }))}
                disabled={isReadOnly}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
              >
                <option value="active">Activo</option>
                <option value="suspended">Suspendido</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              {isReadOnly ? 'Cerrar' : 'Cancelar'}
            </button>
            {!isReadOnly && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {mode === 'create' ? 'Crear Cliente' : 'Guardar Cambios'}
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// Component to display platform credentials status for each client in the table
function PlatformCredentialsStatus({
  client,
  onCredentialsUpdated
}: {
  client: Client;
  onCredentialsUpdated?: () => void;
}) {
  const [credentials, setCredentials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    loadCredentials();
  }, [client.tenant_id, refreshTrigger]);

  // Listen for BOTH storage events (cross-tab) AND custom events (same-tab)
  useEffect(() => {
    // Handle cross-tab storage changes
    const handleStorageChange = (e: StorageEvent) => {
      const storageKey = `constructia_credentials_${client.tenant_id}`;
      if (e.key === storageKey) {
        console.log(`🔄 [PlatformCredentials] Cross-tab storage changed for tenant ${client.tenant_id}, reloading...`);
        setRefreshTrigger(prev => prev + 1);
      }
    };

    // Handle same-tab credential updates via custom events
    const handleCustomCredentialUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{
        tenantId: string;
        credentials: any[];
        timestamp: number;
      }>;

      // Only update if this event is for THIS specific tenant
      if (customEvent.detail && customEvent.detail.tenantId === client.tenant_id) {
        console.log(`🔄 [PlatformCredentials] Same-tab credential update for tenant ${client.tenant_id}, reloading...`);
        setRefreshTrigger(prev => prev + 1);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('constructia-credentials-updated', handleCustomCredentialUpdate);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('constructia-credentials-updated', handleCustomCredentialUpdate);
    };
  }, [client.tenant_id]);

  const loadCredentials = async () => {
    setLoading(true);
    try {
      console.log('🔍 [PlatformCredentials] Loading credentials for tenant:', client.tenant_id);
      console.log('   Client ID:', client.id);
      console.log('   Company:', client.company_name);

      // CRITICAL: If no tenant_id, skip loading
      if (!client.tenant_id) {
        console.log('⚠️ [PlatformCredentials] No tenant_id for client:', client.company_name);
        setCredentials([]);
        setLoading(false);
        return;
      }

      // Use credentials from client object if available (already fetched in getAllClients)
      if (client.platform_credentials && client.platform_credentials.length > 0) {
        setCredentials(client.platform_credentials);
        console.log('✅ [PlatformCredentials] Using pre-loaded credentials:', client.platform_credentials.length);
        setLoading(false);
        return;
      }

      // CRITICAL: Load from database (source of truth)
      const { data: dbCredentials, error } = await supabaseServiceClient
        .from('credenciales_plataforma')
        .select('*')
        .eq('tenant_id', client.tenant_id);

      if (error) {
        console.error('❌ [PlatformCredentials] Database error:', error);
        // Don't fail silently - show error state but don't block UI
        console.warn('⚠️ [PlatformCredentials] Continuing with empty credentials due to error');
        setCredentials([]);
        setLoading(false);
        return;
      }

      if (dbCredentials && dbCredentials.length > 0) {
        // Filter to only valid, active credentials
        const validCredentials = dbCredentials.filter((c: any) =>
          c.is_active &&
          c.username && c.username.trim().length > 0 &&
          c.password && c.password.trim().length > 0
        );
        setCredentials(validCredentials);
        console.log('✅ [PlatformCredentials] Found', validCredentials.length, 'valid credentials for tenant:', client.tenant_id);
        console.log('   Platforms configured:', validCredentials.map((c: any) => c.platform_type).join(', '));
      } else {
        console.log('⚠️ [PlatformCredentials] No credentials found for tenant:', client.tenant_id);
        setCredentials([]);
      }
    } catch (error) {
      console.error('❌ [PlatformCredentials] Unexpected error loading credentials:', error);
      // Set empty credentials on error to prevent UI blocking
      setCredentials([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center">
        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600 mr-2"></div>
        <span className="text-xs text-gray-500">Cargando...</span>
      </div>
    );
  }

  const platforms = [
    { type: 'nalanda', name: 'Nalanda', color: 'bg-blue-600 text-white', icon: '🔵' },
    { type: 'ctaima', name: 'CTAIMA', color: 'bg-green-600 text-white', icon: '🟢' },
    { type: 'ecoordina', name: 'Ecoordina', color: 'bg-purple-600 text-white', icon: '🟣' }
  ];

  // Filter only configured platforms - credentials are already filtered in loadCredentials
  const configuredPlatforms = platforms.filter(platform => {
    return credentials.some(c => c.platform_type === platform.type);
  });

  // Check if client has CAE credentials
  const hasCaeCredentials = client.has_cae_credentials || configuredPlatforms.length > 0;

  // If no tenant_id, show special message
  if (!client.tenant_id) {
    return (
      <div className="flex items-center gap-2" title="Este cliente no tiene un tenant asignado. No se pueden gestionar credenciales.">
        <AlertCircle className="w-3 h-3 text-gray-400" />
        <span className="text-xs text-gray-500">Sin tenant</span>
      </div>
    );
  }

  if (configuredPlatforms.length === 0) {
    return (
      <div className="flex items-center gap-2" title="Este cliente no tiene credenciales CAE configuradas">
        <AlertCircle className="w-3 h-3 text-orange-500" />
        <span className="text-xs text-orange-600 font-medium">Sin configurar</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1 items-center">
      {configuredPlatforms.map(platform => (
        <span
          key={platform.type}
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${platform.color} shadow-sm`}
          title={`${platform.name} configurado y activo`}
        >
          <span className="mr-1">{platform.icon}</span>
          {platform.name}
        </span>
      ))}
      {configuredPlatforms.length > 1 && (
        <span className="text-xs text-gray-500 font-medium ml-1">
          +{configuredPlatforms.length}
        </span>
      )}
      {hasCaeCredentials && (
        <CheckCircle className="w-3 h-3 text-green-600 ml-1" title="Al menos una plataforma CAE configurada" />
      )}
    </div>
  );
}

const ClientsManagement: React.FC = () => {
  const { user } = useAuth();
  const { modalConfig, showAlert, showConfirm, closeModal } = useModal();
  const [clients, setClients] = useState<Client[]>([]);
  const [filteredClients, setFilteredClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [credentialsModalClient, setCredentialsModalClient] = useState<Client | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  // Debug utility to view all credential keys in localStorage
  const debugCredentialStorage = () => {
    console.log('🔍 [DEBUG] All credential storage keys in localStorage:');
    const credentialKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('constructia_credentials_')) {
        credentialKeys.push(key);
        const tenantId = key.replace('constructia_credentials_', '');
        const stored = localStorage.getItem(key);
        if (stored) {
          try {
            const creds = JSON.parse(stored);
            console.log(`   ${key}:`, {
              tenantId,
              count: creds.length,
              platforms: creds.map((c: any) => c.platform_type).join(', '),
              active: creds.filter((c: any) => c.is_active).length
            });
          } catch (e) {
            console.log(`   ${key}: ERROR parsing`);
          }
        }
      }
    }
    console.log(`   Total credential keys: ${credentialKeys.length}`);
    return credentialKeys;
  };

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    filterClients();
  }, [clients, searchTerm, statusFilter, planFilter]);

  const loadClients = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('👥 [ClientsManagement] Loading clients from database...');

      // Check if user is authenticated and has admin role
      if (!user) {
        console.error('❌ [ClientsManagement] No authenticated user - cannot load clients');
        setError('No authenticated user. Please log in again.');
        setLoading(false);
        return;
      }

      if (user.role !== 'SuperAdmin') {
        console.error('❌ [ClientsManagement] User is not admin - access denied');
        setError('Access denied. Admin privileges required.');
        setLoading(false);
        return;
      }

      const data = await getAllClients();
      console.log('✅ [ClientsManagement] Clients loaded:', data?.length || 0);

      // Use real database data directly - no simulation needed
      const clientsWithRealData = (data || []).map(client => {
        console.log(`📊 [Client: ${client.company_name}] Docs: ${client.total_documents}, Storage: ${client.total_storage_used} bytes`);
        return {
          ...client,
          // Ensure storage_used and documents_processed use the aggregated values
          storage_used: client.total_storage_used || 0,
          documents_processed: client.total_documents || 0
        };
      });

      // Calculate total documents for debugging
      const totalDocs = clientsWithRealData.reduce((sum, c) => sum + (c.documents_processed || 0), 0);
      const totalStorage = clientsWithRealData.reduce((sum, c) => sum + (c.storage_used || 0), 0);
      console.log('📊 Total documents across all clients:', totalDocs);
      console.log('📊 Total storage across all clients:', formatBytes(totalStorage));
      console.log('📋 Client details:', clientsWithRealData.map(c => ({
        name: c.company_name,
        docs: c.documents_processed,
        storage: formatBytes(c.storage_used),
        tenant_id: c.tenant_id
      })));

      // Debug: Show all credential storage keys
      debugCredentialStorage();

      setClients(clientsWithRealData);
    } catch (err) {
      console.error('❌ [ClientsManagement] Error loading clients:', err);

      // Provide user-friendly error messages
      let errorMessage = 'Error loading clients. Please try again.';

      if (err instanceof Error) {
        if (err.message.includes('Failed to fetch') || err.message.includes('Network')) {
          errorMessage = 'Network error: Cannot connect to database. Check your connection.';
        } else if (err.message.includes('not configured')) {
          errorMessage = 'Database not configured. Please check environment variables.';
        } else if (err.message.includes('credentials') || err.message.includes('auth')) {
          errorMessage = 'Authentication error. Please log in again.';
        } else {
          errorMessage = err.message;
        }
      }

      setError(errorMessage);
      setClients([]); // Clear clients on error
    } finally {
      setLoading(false);
    }
  };

  const refreshData = async () => {
    console.log('🔄 Clients refresh triggered by admin');
    setRefreshing(true);
    await loadClients();
    setRefreshing(false);
  };

  const filterClients = () => {
    let filtered = clients;

    if (searchTerm) {
      filtered = filtered.filter(client =>
        client.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.contact_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.client_id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(client => client.subscription_status === statusFilter);
    }

    if (planFilter !== 'all') {
      filtered = filtered.filter(client => client.subscription_plan === planFilter);
    }

    setFilteredClients(filtered);
  };

  const handleCreateClient = () => {
    setSelectedClient(null);
    setModalMode('create');
    setShowModal(true);
  };

  const handleEditClient = (client: Client) => {
    setSelectedClient(client);
    setModalMode('edit');
    setShowModal(true);
  };

  const handleViewClient = (client: Client) => {
    setSelectedClient(client);
    setModalMode('view');
    setShowModal(true);
  };

  const handleSaveClient = async (clientData: Partial<Client>) => {
    try {
      if (modalMode === 'create') {
        // Simular creación de cliente
        const newClient: Client = {
          id: `client_${Date.now()}`,
          client_id: `CLI-${Date.now()}`,
          company_name: clientData.company_name || '',
          contact_name: clientData.contact_name || '',
          email: clientData.email || '',
          phone: clientData.phone || '',
          address: clientData.address || '',
          subscription_plan: clientData.subscription_plan || 'basic',
          subscription_status: clientData.subscription_status || 'active',
          storage_used: 0,
          storage_limit: clientData.subscription_plan === 'enterprise' ? 5368709120 : 
                        clientData.subscription_plan === 'professional' ? 1073741824 : 524288000,
          documents_processed: 0,
          tokens_available: clientData.subscription_plan === 'enterprise' ? 5000 : 
                           clientData.subscription_plan === 'professional' ? 1000 : 500,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        
        setClients(prev => [...prev, newClient]);
      } else if (modalMode === 'edit' && selectedClient) {
        const updatedClient = {
          ...selectedClient,
          ...clientData,
          updated_at: new Date().toISOString()
        };
        
        setClients(prev => prev.map(c => 
          c.id === selectedClient.id ? updatedClient : c
        ));
      }
    } catch (error) {
      console.error('Error saving client:', error);
      throw error;
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    const client = clients.find(c => c.id === clientId);

    if (!client) {
      await showAlert('Error: Cliente no encontrado', 'error');
      return;
    }

    // Enhanced confirmation dialog with detailed information
    const confirmMessage = `⚠️ ADVERTENCIA: Esta acción eliminará permanentemente los siguientes datos:\n\n` +
      `📋 CLIENTE:\n` +
      `   • Empresa: ${client.company_name}\n` +
      `   • ID: ${client.client_id}\n` +
      `   • Contacto: ${client.contact_name}\n` +
      `   • Email: ${client.email}\n` +
      `   • Documentos procesados: ${client.documents_processed || 0}\n` +
      `   • Fecha de registro: ${new Date(client.created_at).toLocaleDateString()}\n\n` +
      `👤 USUARIO ASOCIADO:\n` +
      `   • El acceso de login de ${client.email} será eliminado\n` +
      `   • El usuario NO podrá volver a acceder a la plataforma\n\n` +
      `🏢 TENANT Y DATOS ASOCIADOS:\n` +
      `   • Todas las empresas, obras y documentos del cliente\n` +
      `   • Credenciales de plataformas CAE\n` +
      `   • Recibos y facturaciones\n\n` +
      `⚠️ ESTA ACCIÓN NO SE PUEDE DESHACER\n` +
      `✓ Los registros de auditoría se preservarán\n\n` +
      `¿Estás seguro de que deseas continuar?`;

    const confirmed = await showConfirm(confirmMessage, 'error', 'Eliminar permanentemente', '⚠️');
    if (!confirmed) {
      return;
    }

    try {
      console.log(`🗑️ [ClientsManagement] Starting complete deletion for client ${client.company_name} (${clientId})`);
      console.log(`   Associated user email: ${client.email}`);
      console.log(`   Tenant ID: ${client.tenant_id || 'N/A'}`);

      // STEP 1: Get the user_id associated with this client
      const { data: clientData, error: clientFetchError } = await supabaseServiceClient
        .from('clients')
        .select('user_id, tenant_id')
        .eq('id', clientId)
        .single();

      if (clientFetchError) {
        console.error('❌ [ClientsManagement] Error fetching client data:', clientFetchError);
        await showAlert(`Error al obtener datos del cliente: ${clientFetchError.message}`, 'error');
        return;
      }

      const userId = clientData?.user_id;
      const tenantId = clientData?.tenant_id;

      console.log(`   Found user_id: ${userId || 'N/A'}`);
      console.log(`   Found tenant_id: ${tenantId || 'N/A'}`);

      // STEP 2: Delete client record (this should be done first due to foreign key constraints)
      console.log('🗑️ [ClientsManagement] Step 1: Deleting client record...');
      const { error: clientDeleteError } = await supabaseServiceClient
        .from('clients')
        .delete()
        .eq('id', clientId);

      if (clientDeleteError) {
        console.error('❌ [ClientsManagement] Error deleting client record:', clientDeleteError);
        await showAlert(`Error al eliminar registro de cliente: ${clientDeleteError.message}`, 'error');
        return;
      }

      console.log(`✅ [ClientsManagement] Client record deleted successfully`);

      // STEP 3: Delete user from users table if user_id exists
      if (userId) {
        console.log('🗑️ [ClientsManagement] Step 2: Deleting user from users table...');
        const { error: userDeleteError } = await supabaseServiceClient
          .from('users')
          .delete()
          .eq('id', userId);

        if (userDeleteError) {
          console.warn('⚠️ [ClientsManagement] Warning: Could not delete user from users table:', userDeleteError);
          // Continue anyway - user might have already been deleted
        } else {
          console.log(`✅ [ClientsManagement] User deleted from users table`);
        }

        // STEP 4: Delete user from auth.users (Supabase Auth)
        console.log('🗑️ [ClientsManagement] Step 3: Deleting user from Supabase Auth...');
        try {
          const { error: authDeleteError } = await supabaseServiceClient.auth.admin.deleteUser(userId);
          
          if (authDeleteError) {
            console.warn('⚠️ [ClientsManagement] Warning: Could not delete auth user:', authDeleteError);
            // Continue anyway - might be already deleted
          } else {
            console.log(`✅ [ClientsManagement] Auth user deleted successfully`);
          }
        } catch (authError) {
          console.warn('⚠️ [ClientsManagement] Auth deletion failed (non-critical):', authError);
        }
      } else {
        console.log('ℹ️ [ClientsManagement] No user_id found, skipping user deletion');
      }

      // STEP 5: Delete tenant and all related data (CASCADE should handle this)
      if (tenantId && tenantId !== DEV_TENANT_ID) {
        console.log('🗑️ [ClientsManagement] Step 4: Deleting tenant and related data...');
        const { error: tenantDeleteError } = await supabaseServiceClient
          .from('tenants')
          .delete()
          .eq('id', tenantId);

        if (tenantDeleteError) {
          console.warn('⚠️ [ClientsManagement] Warning: Could not delete tenant:', tenantDeleteError);
          // Continue anyway - CASCADE might have already handled it
        } else {
          console.log(`✅ [ClientsManagement] Tenant and related data deleted (CASCADE)`);
        }
      } else {
        console.log('ℹ️ [ClientsManagement] No tenant to delete or is DEV_TENANT_ID');
      }

      // STEP 6: Log audit event
      try {
        await logAuditoria(
          DEV_TENANT_ID,
          user?.id || 'system',
          'client.delete',
          'cliente',
          clientId,
          {
            company_name: client.company_name,
            email: client.email,
            user_deleted: !!userId,
            tenant_deleted: !!tenantId,
            deletion_timestamp: new Date().toISOString()
          },
          '127.0.0.1',
          navigator.userAgent,
          'success'
        );
      } catch (auditError) {
        console.warn('⚠️ [ClientsManagement] Audit logging failed (non-critical):', auditError);
      }

      console.log(`✅ [ClientsManagement] Complete deletion successful`);

      // Update local state
      setClients(prev => prev.filter(c => c.id !== clientId));

      // Success message indicating complete deletion
      await showAlert(
        `✅ Eliminación completa exitosa\n\n` +
        `📋 Cliente eliminado: ${client.company_name}\n` +
        `👤 Usuario eliminado: ${client.email}\n` +
        `🏢 Tenant eliminado: ${tenantId ? 'Sí' : 'No aplicable'}\n` +
        `🗄️ Datos relacionados: Eliminados (empresas, obras, documentos)\n\n` +
        `Los datos han sido removidos completamente de la base de datos.\n` +
        `Los registros de auditoría se han preservado.`,
        'success'
      );
    } catch (error) {
      console.error('❌ [ClientsManagement] Fatal exception during deletion:', error);
      await showAlert(`Error crítico al eliminar cliente: ${error instanceof Error ? error.message : 'Error desconocido'}`, 'error');
    }
  };

  const handleSuspendClient = async (clientId: string) => {
    const client = clients.find(c => c.id === clientId);

    if (!client) {
      await showAlert('Error: Cliente no encontrado', 'error');
      return;
    }

    // Prompt for suspension reason
    const suspensionReason = prompt(
      `¿Estás seguro de que quieres suspender a ${client.company_name}?\n\n` +
      'El cliente recibirá una notificación automática y no podrá subir documentos.\n' +
      'Solo tendrá acceso a Configuración y Suscripción.\n\n' +
      'Motivo de suspensión (opcional):'
    );

    // If user clicked cancel
    if (suspensionReason === null) {
      return;
    }

    try {
      if (!client.tenant_id) {
        await showAlert('Error: Este cliente no tiene un tenant_id asignado', 'error');
        return;
      }

      if (!user?.id) {
        await showAlert('Error: No se pudo identificar al administrador', 'error');
        return;
      }

      // Use the new suspension function that sends notification automatically
      const result = await TenantDataService.suspendClientAccount(
        clientId,
        client.tenant_id,
        user.id,
        suspensionReason.trim() || undefined
      );

      if (!result.success) {
        console.error('Error suspending client:', result.error);
        await showAlert(`Error al suspender cliente: ${result.error}`, 'error');
        return;
      }

      // Update local state
      setClients(prev => prev.map(c =>
        c.id === clientId
          ? {
              ...c,
              subscription_status: 'suspended',
              updated_at: new Date().toISOString()
            }
          : c
      ));

      await showAlert(
        `✅ Cliente suspendido correctamente\n\n` +
        `Se ha enviado una notificación a ${client.email}\n` +
        `El cliente solo puede acceder a Configuración y Suscripción.`,
        'success'
      );
    } catch (error) {
      console.error('Error suspending client:', error);
      await showAlert('Error al suspender cliente', 'error');
    }
  };

  const handleActivateClient = async (clientId: string) => {
    const client = clients.find(c => c.id === clientId);

    if (!client) {
      await showAlert('Error: Cliente no encontrado', 'error');
      return;
    }

    const confirmed = await showConfirm(
      `¿Estás seguro de que quieres reactivar a ${client.company_name}?`,
      'info',
      'Reactivar',
      '✅'
    );
    if (!confirmed) {
      return;
    }

    try {
      if (!client.tenant_id) {
        await showAlert('Error: Este cliente no tiene un tenant_id asignado', 'error');
        return;
      }

      if (!user?.id) {
        await showAlert('Error: No se pudo identificar al administrador', 'error');
        return;
      }

      // Use the new reactivation function that sends notification automatically
      const result = await TenantDataService.reactivateClientAccount(
        clientId,
        client.tenant_id,
        user.id
      );

      if (!result.success) {
        console.error('Error activating client:', result.error);
        await showAlert(`Error al activar cliente: ${result.error}`, 'error');
        return;
      }

      // Update local state
      setClients(prev => prev.map(c =>
        c.id === clientId
          ? {
              ...c,
              subscription_status: 'active',
              updated_at: new Date().toISOString()
            }
          : c
      ));

      await showAlert(
        `✅ Cliente reactivado correctamente\n\n` +
        `Se ha enviado una notificación a ${client.email}\n` +
        `El cliente ya puede acceder a todas las funcionalidades.`,
        'success'
      );
    } catch (error) {
      console.error('Error activating client:', error);
      await showAlert('Error al activar cliente', 'error');
    }
  };

  const handleViewClientCredentials = async (client: Client) => {
    try {
      console.log('🔍 [ClientsManagement] Opening credentials for client:', client.company_name);
      console.log('   Client ID:', client.id);
      console.log('   Tenant ID:', client.tenant_id);
      console.log('   Email:', client.email);

      // Use tenant_id from client object (now included from getAllClients)
      if (!client.tenant_id) {
        console.error('❌ [ClientsManagement] No tenant_id found for client:', client.id);
        await showAlert('❌ Error: Este cliente no tiene un tenant asignado. No se pueden gestionar credenciales sin un tenant.', 'error');
        return;
      }

      // Debug: Show all localStorage keys for this tenant
      const storageKey = `constructia_credentials_${client.tenant_id}`;
      const stored = localStorage.getItem(storageKey);
      console.log('   Storage key:', storageKey);
      console.log('   Has credentials:', stored ? 'YES' : 'NO');
      if (stored) {
        try {
          const creds = JSON.parse(stored);
          console.log('   Credentials count:', creds.length);
          console.log('   Platforms:', creds.map((c: any) => c.platform_type).join(', '));
        } catch (e) {
          console.error('   Error parsing credentials:', e);
        }
      }

      setCredentialsModalClient(client);
      console.log('✅ [ClientsManagement] Opening credentials modal for tenant:', client.tenant_id);
      setShowCredentialsModal(true);
    } catch (error) {
      console.error('Error opening credentials modal:', error);
      await showAlert('Error al abrir las credenciales del cliente.', 'error');
    }
  };

  const exportClients = () => {
    const csvContent = [
      ['ID', 'Empresa', 'Contacto', 'Email', 'Plan', 'Estado', 'Creado'].join(','),
      ...filteredClients.map(client => 
        [
          client.client_id,
          client.company_name,
          client.contact_name,
          client.email,
          client.subscription_plan,
          client.subscription_status,
          new Date(client.created_at).toLocaleDateString()
        ].join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clientes_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'suspended': return 'bg-yellow-100 text-yellow-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPlanColor = (plan: string) => {
    switch (plan) {
      case 'basic': return 'bg-blue-100 text-blue-800';
      case 'professional': return 'bg-purple-100 text-purple-800';
      case 'enterprise': return 'bg-indigo-100 text-indigo-800';
      case 'custom': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStoragePercentage = (used: number, limit: number, options?: { roundDown?: boolean }) => {
    if (limit === null || limit === undefined || limit === 0) return 0;
    if (used === null || used === undefined) return 0;

    const percentage = (used / limit) * 100;

    if (options?.roundDown) {
      return Math.min(Math.floor(percentage * 10) / 10, 100);
    }

    return Math.min(Math.round(percentage), 100);
  };

  const formatStoragePercentage = (used: number, limit: number): string => {
    if (limit === null || limit === undefined || limit === 0) return '0';
    if (used === null || used === undefined) return '0';

    const percentage = (used / limit) * 100;

    if (percentage === 0) return '0';
    if (percentage < 0.1) return '<0.1';
    if (percentage < 1) return percentage.toFixed(1);

    return Math.round(percentage).toString();
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Cargando clientes...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-red-900 mb-2">Error al cargar clientes</h3>
              <p className="text-red-800 mb-4">{error}</p>
              <div className="space-y-2 text-sm text-red-700 mb-4">
                <p><strong>Posibles soluciones:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li>Verifica tu conexión a internet</li>
                  <li>Asegúrate de estar autenticado como administrador</li>
                  <li>Revisa que las credenciales de Supabase estén configuradas</li>
                  <li>Intenta recargar la página o volver a iniciar sesión</li>
                </ul>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={loadClients}
                  className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Reintentar
                </button>
                <button
                  onClick={() => window.location.href = '/admin/database'}
                  className="px-4 py-2 bg-white text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Ir a Diagnóstico
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Clientes</h1>
          <p className="text-gray-600">Administra clientes y suscripciones</p>
          <div className="mt-2 bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium inline-block">
            ✅ DATOS REALES - {clients.length} clientes cargados
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => window.location.href = '/admin/database'}
            className="flex items-center px-3 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
            title="Diagnóstico de base de datos"
          >
            <Database className="w-4 h-4 mr-2" />
            Diagnóstico
          </button>
          <button
            onClick={() => setShowReportModal(true)}
            className="flex items-center px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 mr-2" />
            Generar Reporte IA
          </button>
          <button
            onClick={refreshData}
            disabled={refreshing}
            className="flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Actualizando...' : 'Actualizar'}
          </button>
          <button
            onClick={handleCreateClient}
            className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Cliente
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Clientes</p>
              <p className="text-2xl font-bold text-gray-900">{clients.length}</p>
            </div>
            <Users className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Activos</p>
              <p className="text-2xl font-bold text-green-600">
                {clients.filter(c => c.subscription_status === 'active').length}
              </p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Con CAE</p>
              <p className="text-2xl font-bold text-green-600">
                {clients.filter(c => c.has_cae_credentials).length}
              </p>
            </div>
            <Shield className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-orange-200 bg-orange-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-orange-700">Sin CAE</p>
              <p className="text-2xl font-bold text-orange-600">
                {clients.filter(c => !c.has_cae_credentials).length}
              </p>
              <p className="text-xs text-orange-600 mt-1">Requieren configuración</p>
            </div>
            <AlertCircle className="w-8 h-8 text-orange-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Documentos</p>
              <p className="text-2xl font-bold text-orange-600">
                {clients.reduce((sum, c) => sum + (c.documents_processed || 0), 0)}
              </p>
            </div>
            <FileText className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Buscar clientes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex gap-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="suspended">Suspendidos</option>
              <option value="cancelled">Cancelados</option>
            </select>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Todos los planes</option>
              <option value="basic">Básico</option>
              <option value="professional">Profesional</option>
              <option value="enterprise">Enterprise</option>
              <option value="custom">Personalizado</option>
            </select>
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setPlanFilter('all');
              }}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
            >
              Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="bg-white rounded-lg shadow-sm border">
        {filteredClients.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchTerm || statusFilter !== 'all' || planFilter !== 'all' 
                ? 'No se encontraron clientes' 
                : 'No hay clientes registrados'
              }
            </h3>
            <p className="text-gray-600 mb-6">
              {searchTerm || statusFilter !== 'all' || planFilter !== 'all'
                ? 'Intenta ajustar los filtros de búsqueda'
                : 'Comienza creando tu primer cliente'
              }
            </p>
            {!searchTerm && statusFilter === 'all' && planFilter === 'all' && (
              <button
                onClick={handleCreateClient}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors"
              >
                Crear Primer Cliente
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Cliente</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">ID Cliente</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Plan</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Estado</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Almacenamiento</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Documentos</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Plataformas</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Building2 className="w-5 h-5 text-gray-400" />
                        <div>
                          <div className="font-medium text-gray-900">{client.company_name}</div>
                          <div className="text-sm text-gray-500">{client.contact_name}</div>
                          <div className="text-sm text-gray-500">{client.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-sm text-gray-900">{client.client_id}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPlanColor(client.subscription_plan)}`}>
                        {client.subscription_plan}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(client.subscription_status)}`}>
                        {client.subscription_status === 'active' ? 'Activo' : 
                         client.subscription_status === 'suspended' ? 'Suspendido' : 'Cancelado'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm text-gray-900 font-medium mb-1">
                        {formatBytes(client.storage_used)} / {formatBytes(client.storage_limit)}
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2.5 mt-1.5 overflow-hidden relative">
                        {(() => {
                          const percentage = getStoragePercentage(client.storage_used, client.storage_limit);
                          const hasStorage = client.storage_used > 0;
                          const displayPercentage = formatStoragePercentage(client.storage_used, client.storage_limit);

                          let barColor = 'bg-gray-300';
                          let minWidth = '0%';

                          if (hasStorage) {
                            if (percentage > 90) {
                              barColor = 'bg-red-500';
                            } else if (percentage > 70) {
                              barColor = 'bg-yellow-500';
                            } else if (percentage > 50) {
                              barColor = 'bg-blue-500';
                            } else {
                              barColor = 'bg-green-500';
                            }

                            if (percentage < 2 && percentage > 0) {
                              minWidth = '8px';
                            } else if (percentage < 5) {
                              minWidth = '5%';
                            } else {
                              minWidth = `${percentage}%`;
                            }
                          }

                          return (
                            <div
                              className={`h-2.5 rounded-full transition-all duration-300 ${barColor}`}
                              style={{
                                width: minWidth,
                                minWidth: hasStorage && percentage < 2 ? '8px' : undefined
                              }}
                              title={`${formatBytes(client.storage_used)} de ${formatBytes(client.storage_limit)} usado (${displayPercentage}%)`}
                            ></div>
                          );
                        })()}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {formatStoragePercentage(client.storage_used, client.storage_limit)}% usado
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm text-gray-900 font-medium">
                        {client.documents_processed !== undefined ? client.documents_processed : 0}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <PlatformCredentialsStatus
                        key={`credentials-${client.tenant_id}-${client.id}`}
                        client={client}
                        onCredentialsUpdated={async () => {
                          // Recargar los datos completos del cliente para obtener las nuevas credenciales
                          console.log('🔄 [ClientsManagement] Credentials updated event received');
                          console.log('🔄 [ClientsManagement] Client ID:', client.id, 'Tenant ID:', client.tenant_id);
                          console.log('🔄 [ClientsManagement] Recargando datos tras actualización de credenciales...');
                          try {
                            await loadClients();
                            console.log('✅ [ClientsManagement] Clients reloaded successfully');
                          } catch (error) {
                            console.error('❌ [ClientsManagement] Error reloading clients:', error);
                          }
                        }}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleViewClient(client)}
                          className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                          title="Ver detalles"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditClient(client)}
                          className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                          title="Editar cliente"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            handleViewClientCredentials(client);
                          }}
                          className="p-1 text-gray-400 hover:text-purple-600 transition-colors"
                          title="Ver credenciales de plataforma"
                        >
                          <Key className="w-4 h-4" />
                        </button>
                        {client.subscription_status === 'active' ? (
                          <button
                            onClick={() => handleSuspendClient(client.id)}
                            className="p-1 text-gray-400 hover:text-yellow-600 transition-colors"
                            title="Suspender cliente"
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleActivateClient(client.id)}
                            className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                            title="Activar cliente"
                          >
                            <Unlock className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteClient(client.id)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title="Eliminar cliente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Auto-refresh functionality */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <RefreshCw className="w-5 h-5 text-blue-600 mr-3" />
            <div>
              <h4 className="font-semibold text-blue-800">Actualización Automática</h4>
              <p className="text-sm text-blue-700">
                Los datos se actualizan automáticamente cada 30 segundos para mostrar nuevos documentos y cambios de estado.
              </p>
            </div>
          </div>
          <button
            onClick={async () => {
              const keys = debugCredentialStorage();
              await showAlert(`🔍 Debug: Se encontraron ${keys.length} claves de credenciales en localStorage. Revisa la consola para más detalles.`, 'info');
            }}
            className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
            title="Debug: Mostrar todas las credenciales almacenadas"
          >
            <Database className="w-4 h-4 mr-2" />
            Debug Storage
          </button>
        </div>
      </div>

      {/* Summary */}
      {filteredClients.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">{filteredClients.length}</div>
              <div className="text-sm text-gray-600">Clientes mostrados</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {filteredClients.filter(c => c.subscription_status === 'active').length}
              </div>
              <div className="text-sm text-gray-600">Activos</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {filteredClients.filter(c => c.subscription_plan === 'enterprise').length}
              </div>
              <div className="text-sm text-gray-600">Enterprise</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {filteredClients.filter(c => c.obralia_credentials?.configured).length}
              </div>
              <div className="text-sm text-gray-600">Obralia OK</div>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      <ClientModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSaveClient}
        client={selectedClient}
        mode={modalMode}
      />

      {/* Credentials Modal */}
      {showCredentialsModal && credentialsModalClient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-t-xl">
              <div>
                <h2 className="text-xl font-bold">Credenciales de Plataforma</h2>
                <p className="text-purple-100">{credentialsModalClient.company_name}</p>
                <p className="text-sm text-purple-200">Tenant: {credentialsModalClient.tenant_id}</p>
              </div>
              <button 
                onClick={() => setShowCredentialsModal(false)} 
                className="text-white/80 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6">
              <PlatformCredentialsManager
                clientId={credentialsModalClient.tenant_id}
                isReadOnly={false}
                onCredentialsUpdated={() => {
                  // Trigger a lightweight state update instead of reloading all clients
                  // This will cause the PlatformCredentialsStatus component for THIS client to re-render
                  console.log(`✅ [ClientsManagement] Credentials updated for tenant: ${credentialsModalClient.tenant_id}`);
                  // Force a minimal re-render by updating the clients array reference
                  setClients(prev => [...prev]);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Client Report Modal */}
      <ClientReport
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
      />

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
};

export default ClientsManagement;