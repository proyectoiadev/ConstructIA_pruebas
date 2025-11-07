import React, { useState, useEffect } from 'react';
import {
  Users,
  FileText,
  Clock,
  CheckCircle,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Download,
  Upload,
  Eye,
  Edit,
  Trash2,
  Play,
  Pause,
  Search,
  Filter,
  Building2,
  FolderOpen,
  Globe,
  Key,
  Settings,
  Activity,
  BarChart3,
  Target,
  Zap,
  Database,
  Shield,
  Mail,
  Bell,
  Calendar,
  User,
  Plus,
  X,
  Save,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  Edit3
} from 'lucide-react';
import { manualManagementService, type ManualDocument, type ClientGroup, type PlatformCredential } from '../../lib/manual-management-service';
import { useAuth } from '../../lib/auth-context';
import PlatformCredentialsModal from './PlatformCredentialsModal';
import ConfirmModal from '../common/ConfirmModal';
import { openDocumentInNewTab } from '../../utils/document-helpers';
import { useModal } from '../../hooks/useModal';
import { getStatusColor, getStatusText, getStatusIcon, isProcessingStatus } from '../../utils/document-status';

interface QueueStats {
  total: number;
  pending: number;
  in_progress: number;
  uploaded: number;
  errors: number;
  urgent: number;
  high: number;
  normal: number;
  low: number;
  corrupted: number;
  validated: number;
}

interface UploadSession {
  id: string;
  admin_user_id: string;
  session_start: string;
  session_end?: string;
  documents_processed: number;
  documents_uploaded: number;
  documents_with_errors: number;
  session_notes: string;
  session_status: 'active' | 'paused' | 'completed' | 'cancelled';
}

export default function ManualManagement() {
  const { user } = useAuth();
  const { modalConfig, showAlert, closeModal } = useModal();
  const [activeTab, setActiveTab] = useState<'queue' | 'clients' | 'sessions' | 'credentials'>('queue');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clientGroups, setClientGroups] = useState<ClientGroup[]>([]);
  const [queueStats, setQueueStats] = useState<QueueStats>({
    total: 0, pending: 0, in_progress: 0, uploaded: 0, errors: 0,
    urgent: 0, high: 0, normal: 0, low: 0, corrupted: 0, validated: 0
  });
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [processingBatch, setProcessingBatch] = useState(false);
  const [currentSession, setCurrentSession] = useState<UploadSession | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [selectedClient, setSelectedClient] = useState<string>('all');
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [selectedClientForCredentials, setSelectedClientForCredentials] = useState<ClientGroup | null>(null);
  const [editingDocument, setEditingDocument] = useState<string | null>(null);
  const [documentPlatforms, setDocumentPlatforms] = useState<{[docId: string]: string}>({});
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'warning' | 'danger' | 'info' | 'success';
    emoji?: string;
    details?: string[];
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'warning',
    onConfirm: () => {}
  });
  
  const [errorModal, setErrorModal] = useState<{
    isOpen: boolean;
    documentId: string;
    documentName: string;
    platformTarget: string;
  }>({
    isOpen: false,
    documentId: '',
    documentName: '',
    platformTarget: ''
  });
  
  const [errorReason, setErrorReason] = useState('');

  const handleEditDocumentPlatform = (docId: string, currentPlatform: string) => {
    setEditingDocument(docId);
    setDocumentPlatforms(prev => ({ ...prev, [docId]: currentPlatform }));
  };

  const handleSavePlatformChange = async (docId: string) => {
    const newPlatform = documentPlatforms[docId];
    if (!newPlatform) return;

    try {
      // Update the platform in the queue item's notes
      const success = await manualManagementService.updateDocumentStatus(
        docId,
        'pending', // Keep current status
        newPlatform,
        `Plataforma cambiada a ${newPlatform} por administrador`
      );

      if (success) {
        setEditingDocument(null);
        await refreshData();
        await showAlert(`✅ Plataforma actualizada a ${newPlatform}`, 'success');
      } else {
        await showAlert('❌ Error al actualizar plataforma', 'error');
      }
    } catch (error) {
      console.error('Error updating platform:', error);
      await showAlert('❌ Error al actualizar plataforma', 'error');
    }
  };

  const handleCancelPlatformEdit = (docId: string) => {
    setEditingDocument(null);
    setDocumentPlatforms(prev => {
      const newState = { ...prev };
      delete newState[docId];
      return newState;
    });
  };

  const platformOptions = [
    { id: 'nalanda', name: 'Nalanda/Obralia', color: 'bg-blue-600', icon: Globe },
    { id: 'ctaima', name: 'CTAIMA', color: 'bg-green-600', icon: Target },
    { id: 'ecoordina', name: 'Ecoordina', color: 'bg-purple-600', icon: Building2 }
  ];
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load data sequentially to avoid overwhelming the database
      console.log('📋 [ManualManagement] Loading manual management data...');
      
      const groups = await manualManagementService.getClientGroups();
      console.log('📋 [ManualManagement] Client groups loaded:', groups.length);
      setClientGroups(groups);
      
      const stats = await manualManagementService.getQueueStats();
      console.log('📊 [ManualManagement] Queue stats loaded:', stats);
      setQueueStats(stats);

      console.log('✅ [ManualManagement] Data loaded - Total documents in queue:', stats.total);
    } catch (error) {
      console.error('Error loading manual management data:', error);
      // Set fallback data instead of empty arrays
      setClientGroups([]);
      setQueueStats({
        total: 0, pending: 0, in_progress: 0, uploaded: 0, errors: 0,
        urgent: 0, high: 0, normal: 0, low: 0, corrupted: 0, validated: 0
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshData = async () => {
    console.log('🔄 [ManualManagement] Manual refresh triggered by admin');
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDocumentSelection = (documentId: string, checked: boolean) => {
    if (checked) {
      setSelectedDocuments(prev => [...prev, documentId]);
    } else {
      setSelectedDocuments(prev => prev.filter(id => id !== documentId));
    }
  };

  const handleSelectAll = (documents: ManualDocument[]) => {
    const documentIds = documents.map(d => d.id);
    setSelectedDocuments(prev => {
      const allSelected = documentIds.every(id => prev.includes(id));
      if (allSelected) {
        return prev.filter(id => !documentIds.includes(id));
      } else {
        return [...new Set([...prev, ...documentIds])];
      }
    });
  };

  const handleProcessBatch = async () => {
    if (selectedDocuments.length === 0) {
      setConfirmModal({
        isOpen: true,
        title: 'Sin Documentos Seleccionados',
        message: 'Debes seleccionar al menos un documento para procesar.',
        type: 'warning',
        emoji: '📋',
        confirmText: 'Entendido',
        cancelText: '',
        onConfirm: () => {}
      });
      return;
    }

    setConfirmModal({
      isOpen: true,
      title: 'Procesar Documentos',
      message: `¿Deseas procesar ${selectedDocuments.length} documento(s) seleccionado(s)?`,
      type: 'info',
      emoji: '🔄',
      details: [
        `📊 Total de documentos: ${selectedDocuments.length}`,
        '🔄 Los documentos se marcarán como "Subiendo"',
        '📝 Se registrará en el historial de sesión',
        '✅ Podrás marcarlos como completados después'
      ],
      confirmText: 'Procesar',
      cancelText: 'Cancelar',
      onConfirm: async () => {
        try {
          setProcessingBatch(true);
          
          // Start session if not active
          let sessionId = currentSession?.id;
      if (!sessionId) {
        sessionId = await manualManagementService.startUploadSession(user?.id || 'admin');
        if (sessionId) {
          setCurrentSession({
            id: sessionId,
            admin_user_id: user?.id || 'admin',
            session_start: new Date().toISOString(),
            documents_processed: 0,
            documents_uploaded: 0,
            documents_with_errors: 0,
            session_notes: '',
            session_status: 'active'
          });
        }
      }

      if (!sessionId) {
        await showAlert('Error al iniciar sesión de procesamiento', 'error');
        return;
      }

      // Process documents
      const results = await manualManagementService.processDocumentsBatch(
        selectedDocuments,
        sessionId,
        user?.id || 'admin'
      );

      // Update session stats
      if (currentSession) {
        setCurrentSession(prev => prev ? {
          ...prev,
          documents_processed: prev.documents_processed + selectedDocuments.length,
          documents_uploaded: prev.documents_uploaded + results.success,
          documents_with_errors: prev.documents_with_errors + results.errors
        } : null);
      }

      // Clear selection and refresh
      setSelectedDocuments([]);
      await refreshData();

      // Show success modal instead of alert
      setConfirmModal({
        isOpen: true,
        title: 'Procesamiento Completado',
        message: `Los documentos se han procesado exitosamente.`,
        type: 'success',
        emoji: '✅',
        details: [
          `✅ Documentos exitosos: ${results.success}`,
          `❌ Documentos con errores: ${results.errors}`,
          `📊 Total procesados: ${selectedDocuments.length}`
        ],
        confirmText: 'Entendido',
        cancelText: '',
        onConfirm: () => {}
      });
    } catch (error) {
      console.error('Error processing batch:', error);
      setConfirmModal({
        isOpen: true,
        title: 'Error de Procesamiento',
        message: 'Ocurrió un error al procesar los documentos seleccionados.',
        type: 'danger',
        emoji: '❌',
        onConfirm: () => {}
      });
    } finally {
      setProcessingBatch(false);
    }
      }
    });
  };

  const handleEndSession = async () => {
    if (!currentSession) return;

    try {
      const success = await manualManagementService.endUploadSession(
        currentSession.id,
        `Session completed: ${currentSession.documents_processed} processed, ${currentSession.documents_uploaded} uploaded`
      );

      if (success) {
        setCurrentSession(null);
        await showAlert('✅ Sesión finalizada correctamente', 'success');
      }
    } catch (error) {
      console.error('Error ending session:', error);
      await showAlert('❌ Error al finalizar sesión', 'error');
    }
  };

  const handleDownloadDocument = async (documentId: string, fileName: string) => {
    try {
      console.log(`⬇️ [ManualManagement] Downloading document: ${fileName}`);
      
      const downloadUrl = await manualManagementService.downloadDocument(documentId);
      
      if (downloadUrl) {
        // CRITICAL: ALWAYS use new tab with download attribute
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = fileName;
        link.target = '_blank';              // ← FUERZA nueva pestaña si no descarga
        link.rel = 'noopener noreferrer';    // ← Seguridad
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        
        // Remove after delay
        setTimeout(() => {
          if (link.parentNode) {
            document.body.removeChild(link);
          }
        }, 100);
        
        console.log('✅ [ManualManagement] Download initiated (or opened in new tab)');
      } else {
        setConfirmModal({
          isOpen: true,
          title: 'Error de Descarga',
          message: 'No se pudo generar el enlace de descarga del documento.',
          type: 'danger',
          emoji: '❌',
          confirmText: 'Entendido',
          cancelText: '',
          onConfirm: () => {}
        });
      }
    } catch (error) {
      console.error('Error downloading document:', error);
      setConfirmModal({
        isOpen: true,
        title: 'Error al Descargar',
        message: 'Ocurrió un error al intentar descargar el documento.',
        type: 'danger',
        emoji: '❌',
        confirmText: 'Entendido',
        cancelText: '',
        onConfirm: () => {}
      });
    }
  };

  const handleViewDocument = async (documentId: string, fileName: string) => {
    try {
      console.log(`👁️ [ManualManagement] Viewing document: ${fileName}`);
      
      const viewUrl = await manualManagementService.downloadDocument(documentId);
      
      if (viewUrl) {
        // CRITICAL: ALWAYS open in new tab using helper
        openDocumentInNewTab(viewUrl, fileName);
      } else {
        setConfirmModal({
          isOpen: true,
          title: 'Error al Visualizar',
          message: 'No se pudo generar el enlace para visualizar el documento.',
          type: 'danger',
          emoji: '❌',
          confirmText: 'Entendido',
          cancelText: '',
          onConfirm: () => {}
        });
      }
    } catch (error) {
      console.error('Error viewing document:', error);
      setConfirmModal({
        isOpen: true,
        title: 'Error de Visualización',
        message: 'Ocurrió un error al intentar visualizar el documento.',
        type: 'danger',
        emoji: '❌',
        confirmText: 'Entendido',
        cancelText: '',
        onConfirm: () => {}
      });
    }
  };
  const handleUpdateDocumentStatus = async (
    documentId: string,
    newStatus: ManualDocument['status'],
    targetPlatform?: string,
    customNotes?: string
  ) => {
    try {
      const notes = customNotes || `Status updated by admin to ${newStatus} ${targetPlatform ? `for ${targetPlatform}` : ''}`;
      
      const success = await manualManagementService.updateDocumentStatus(
        documentId,
        newStatus,
        targetPlatform,
        notes
      );

      if (success) {
        await refreshData();

        if (newStatus === 'validated') {
          await showAlert(
            '✅ DOCUMENTO VALIDADO - Cliente Notificado\n\n' +
            'Acciones completadas:\n' +
            '• 📧 Cliente notificado de la validación\n' +
            '• ✅ Documento marcado como validado\n' +
            '• 🗑️ Archivo eliminado del servidor (cumplimiento LOPD/RGPD)\n' +
            '• 🗑️ Registro eliminado de la base de datos\n' +
            '• 📝 Auditoría preservada para cumplimiento legal\n\n' +
            '🇪🇸 Eliminación conforme a LOPD y RGPD\n' +
            'El archivo ya no es accesible para ningún usuario.',
            'success'
          );
        } else if (newStatus === 'error') {
          await showAlert(
            '❌ DOCUMENTO MARCADO COMO ERROR - Cliente Notificado\n\n' +
            'Acciones completadas:\n' +
            '• 📧 Cliente notificado del error\n' +
            '• ❌ Documento marcado como ERROR en panel del cliente\n' +
            '• 🗑️ Documento eliminado de la cola del administrador\n' +
            '• 📋 Cliente debe volver a subir el documento\n' +
            '• 📝 Registrado en auditoría\n\n' +
            `Razón del error: ${customNotes || 'Error al procesar'}`,
            'warning'
          );
        } else {
          await showAlert(`✅ Estado actualizado a: ${getStatusText(newStatus)}`, 'success');
        }
      } else {
        await showAlert('❌ Error al actualizar estado', 'error');
      }
    } catch (error) {
      console.error('Error updating document status:', error);
      await showAlert('❌ Error al actualizar estado', 'error');
    }
  };

  const handleViewCredentials = (client: ClientGroup) => {
    setSelectedClientForCredentials(client);
    setShowCredentialsModal(true);
  };

  // Status utilities now imported from shared utils
  
  // Local function for status icons (returns React components)
  const getStatusIconComponent = (status: string) => {
    const normalizedStatus = status?.toLowerCase() || '';
    
    // Map to icon components
    if (['queued', 'pending', 'en_cola'].includes(normalizedStatus)) {
      return <Clock className="w-4 h-4" />;
    } else if (['in_progress', 'uploading', 'procesando', 'processing'].includes(normalizedStatus)) {
      return <Upload className="w-4 h-4" />;
    } else if (['uploaded', 'subido', 'completed'].includes(normalizedStatus)) {
      return <CheckCircle className="w-4 h-4" />;
    } else if (normalizedStatus === 'validated') {
      return <CheckCircle className="w-4 h-4" />;
    } else if (normalizedStatus === 'error') {
      return <XCircle className="w-4 h-4" />;
    } else if (normalizedStatus === 'corrupted') {
      return <AlertTriangle className="w-4 h-4" />;
    } else {
      return <Clock className="w-4 h-4" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'normal': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // getStatusText now imported from shared utils

  const getPriorityText = (priority: string) => {
    switch (priority) {
      case 'urgent': return '🔴 Urgente';
      case 'high': return '🟠 Alta';
      case 'normal': return '🔵 Normal';
      case 'low': return '🟢 Baja';
      default: return priority;
    }
  };

  // Get all documents from all clients for filtering
  const allDocuments = clientGroups.flatMap(client => 
    client.companies.flatMap(company => 
      company.projects.flatMap(project => 
        project.documents.map(doc => ({
          ...doc,
          client_name: client.client_name,
          company_name: company.company_name,
          project_name: project.project_name
        }))
      )
    )
  );

  const filteredDocuments = allDocuments.filter(doc => {
    const matchesSearch = !searchTerm || 
      doc.original_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.project_name.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || doc.priority === priorityFilter;
    const matchesClient = selectedClient === 'all' || doc.client_id === selectedClient;
    
    // CRITICAL: Exclude documents with 'error' status from main queue (they appear in client's error list)
    // Only show error documents if explicitly filtering by error status
    const excludeErrors = statusFilter !== 'error' && doc.status === 'error';
    
    return matchesSearch && matchesStatus && matchesPriority && matchesClient && !excludeErrors;
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const calculateQueueTime = (createdAt: string): string => {
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now.getTime() - created.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays}d ${diffHours % 24}h`;
    if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m`;
    return `${diffMins}m`;
  };

  const groupDocumentsByDate = (documents: typeof allDocuments) => {
    const grouped: { [key: string]: typeof allDocuments } = {};
    documents.forEach(doc => {
      const date = new Date(doc.created_at).toLocaleDateString('es-ES');
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push(doc);
    });
    return grouped;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando cola de gestión manual...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <Users className="w-8 h-8" />
              <h2 className="text-2xl font-bold">Gestión Manual de Documentos</h2>
            </div>
            <p className="text-purple-100 mb-4">
              Cola FIFO para procesamiento manual de documentos subidos por clientes
            </p>
            <div className="space-y-1 text-sm text-purple-100">
              <div>• 📋 Cola FIFO con {queueStats.total} documentos pendientes</div>
              <div>• 🔄 Actualización OnDemand de la Cola Adhoc </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">{queueStats.total}</div>
            <div className="text-sm text-purple-200">Documentos en Cola</div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-7 gap-3 mt-6">
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-yellow-200">{queueStats.pending}</div>
            <div className="text-xs text-purple-100">⏳ Pendientes</div>
          </div>
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-blue-200">{queueStats.in_progress}</div>
            <div className="text-xs text-purple-100">🔄 Procesando</div>
          </div>
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-green-200">{queueStats.uploaded}</div>
            <div className="text-xs text-purple-100">✅ Subidos</div>
          </div>
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-red-200">{queueStats.errors}</div>
            <div className="text-xs text-purple-100">❌ Errores</div>
          </div>
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-orange-200">{queueStats.corrupted}</div>
            <div className="text-xs text-purple-100">⚠️ Corruptos</div>
          </div>
          <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
            <div className="text-xl font-bold text-emerald-200">{queueStats.validated}</div>
            <div className="text-xs text-purple-100">🎯 Validados</div>
          </div>
          <div className="bg-red-500/30 backdrop-blur-sm rounded-lg p-3 text-center border-2 border-red-300">
            <div className="text-xl font-bold text-red-100">
              {allDocuments.filter(doc => {
                const hoursInQueue = (Date.now() - new Date(doc.created_at).getTime()) / (1000 * 60 * 60);
                // CRITICAL: Count ALL non-completed documents >4h
                return hoursInQueue > 4 && !['uploaded', 'validated'].includes(doc.status);
              }).length}
            </div>
            <div className="text-xs text-red-100 font-bold">🚨 Retrasados +4h</div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex-1 px-4 py-3 rounded-md font-medium transition-colors ${
            activeTab === 'queue' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <FileText className="w-5 h-5 inline mr-2" />
          Cola de Documentos
        </button>
        <button
          onClick={() => setActiveTab('clients')}
          className={`flex-1 px-4 py-3 rounded-md font-medium transition-colors ${
            activeTab === 'clients' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Users className="w-5 h-5 inline mr-2" />
          Vista por Clientes
        </button>
        <button
          onClick={() => setActiveTab('sessions')}
          className={`flex-1 px-4 py-3 rounded-md font-medium transition-colors ${
            activeTab === 'sessions' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Activity className="w-5 h-5 inline mr-2" />
          Sesiones de Trabajo
        </button>
        <button
          onClick={() => setActiveTab('credentials')}
          className={`flex-1 px-4 py-3 rounded-md font-medium transition-colors ${
            activeTab === 'credentials' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Key className="w-5 h-5 inline mr-2" />
          Credenciales
        </button>
      </div>

      {/* Tab: Cola de Documentos */}
      {activeTab === 'queue' && (
        <div className="space-y-6">
          {/* Session Status */}
          {currentSession && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Activity className="w-5 h-5 text-green-600 mr-3" />
                  <div>
                    <h4 className="font-semibold text-green-800">Sesión Activa</h4>
                    <p className="text-sm text-green-700">
                      Procesados: {currentSession.documents_processed} | 
                      Subidos: {currentSession.documents_uploaded} | 
                      Errores: {currentSession.documents_with_errors}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleEndSession}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm"
                >
                  Finalizar Sesión
                </button>
              </div>
            </div>
          )}

          {/* Filters and Actions */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex flex-col lg:flex-row gap-4 items-center">
              {/* Search */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por documento, cliente, empresa..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Filters */}
              <div className="flex gap-3">
                <select
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500"
                >
                  <option value="all">Todos los clientes</option>
                  {clientGroups.map(client => (
                    <option key={client.client_id} value={client.client_id}>
                      {client.client_name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500"
                >
                  <option value="all">Todos los estados</option>
                  <option value="pending">Pendientes</option>
                  <option value="uploading">Subiendo</option>
                  <option value="uploaded">Subidos</option>
                  <option value="error">Errores</option>
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500"
                >
                  <option value="all">Todas las prioridades</option>
                  <option value="urgent">Urgente</option>
                  <option value="high">Alta</option>
                  <option value="normal">Normal</option>
                  <option value="low">Baja</option>
                </select>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={refreshData}
                  disabled={refreshing}
                  className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg flex items-center disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Actualizando...' : 'Actualizar'}
                </button>

                {selectedDocuments.length > 0 && (
                  <button
                    onClick={handleProcessBatch}
                    disabled={processingBatch}
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center disabled:opacity-50"
                  >
                    {processingBatch ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Procesando...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Procesar {selectedDocuments.length}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Documents Table */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {filteredDocuments.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {searchTerm || statusFilter !== 'all' || priorityFilter !== 'all' || selectedClient !== 'all'
                    ? 'No se encontraron documentos'
                    : 'No hay documentos en la cola'
                  }
                </h3>
                <p className="text-gray-600">
                  {searchTerm || statusFilter !== 'all' || priorityFilter !== 'all' || selectedClient !== 'all'
                    ? 'Intenta ajustar los filtros de búsqueda'
                    : 'Los documentos aparecerán aquí cuando los clientes los suban'
                  }
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left py-3 px-4">
                        <input
                          type="checkbox"
                          checked={filteredDocuments.length > 0 && filteredDocuments.every(doc => selectedDocuments.includes(doc.id))}
                          onChange={() => handleSelectAll(filteredDocuments)}
                          className="rounded text-purple-600"
                        />
                      </th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Pos.</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Documento</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Cliente</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Empresa</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Proyecto</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Tipo</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Tamaño</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Prioridad</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Estado</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Plataforma</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Fecha Subida</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Tiempo en Cola</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {(() => {
                      // Group documents by date
                      const groupedByDate = groupDocumentsByDate(filteredDocuments);
                      const dates = Object.keys(groupedByDate).sort((a, b) => {
                        return new Date(b.split('/').reverse().join('-')).getTime() - 
                               new Date(a.split('/').reverse().join('-')).getTime();
                      });

                      return dates.map(date => (
                        <React.Fragment key={date}>
                          {/* Date Separator Row */}
                          <tr className="bg-gradient-to-r from-blue-50 to-purple-50 border-t-2 border-b-2 border-blue-300">
                            <td colSpan={13} className="py-4 px-6">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Calendar className="w-5 h-5 text-blue-600" />
                                  <span className="font-bold text-blue-900 text-base">
                                    📅 {date}
                                  </span>
                                  <span className="text-sm text-blue-700 font-medium">
                                    ({groupedByDate[date].length} documento{groupedByDate[date].length > 1 ? 's' : ''})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {(() => {
                                    // Count overdue documents for this date
                                    // CRITICAL: Include ALL non-completed statuses (queued, in_progress, error, corrupted)
                                    const overdueCount = groupedByDate[date].filter(doc => {
                                      const hoursInQueue = (Date.now() - new Date(doc.created_at).getTime()) / (1000 * 60 * 60);
                                      // Alert if >4h and still processing
                                      return hoursInQueue > 4 && isProcessingStatus(doc.status);
                                    }).length;

                                    const hasOverdue = overdueCount > 0;

                                    // ALWAYS show the badge, but style it differently
                                    return (
                                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full border-2 ${
                                        hasOverdue 
                                          ? 'bg-red-100 border-red-500 animate-pulse' 
                                          : 'bg-green-50 border-green-500'
                                      }`}>
                                        <AlertTriangle className={`w-4 h-4 ${
                                          hasOverdue ? 'text-red-600' : 'text-green-600'
                                        }`} />
                                        <span className={`text-xs font-bold ${
                                          hasOverdue ? 'text-red-700' : 'text-green-700'
                                        }`}>
                                          {hasOverdue ? (
                                            <>🚨 {overdueCount} retrasado{overdueCount > 1 ? 's' : ''} +4h</>
                                          ) : (
                                            <>✓ Sin retrasos (+4h)</>
                                          )}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                            </td>
                          </tr>

                          {/* Documents for this date */}
                          {groupedByDate[date].map((doc) => {
                            // Calculate time in queue
                            const hoursInQueue = (Date.now() - new Date(doc.created_at).getTime()) / (1000 * 60 * 60);
                            // CRITICAL: Alert for any non-completed status, not just 'pending'
                            const isOverdue = hoursInQueue > 4 && !['uploaded', 'validated'].includes(doc.status);
                            
                            return (
                              <tr 
                                key={doc.id} 
                                className={`hover:bg-gray-50 ${
                                  isOverdue ? 'bg-red-50 border-l-4 border-l-red-500' : ''
                                }`}
                              >
                                <td className="py-3 px-4">
                                  <input
                                    type="checkbox"
                                    checked={selectedDocuments.includes(doc.id)}
                                    onChange={(e) => handleDocumentSelection(doc.id, e.target.checked)}
                                    className="rounded text-purple-600"
                                  />
                                </td>
                                <td className="py-3 px-4 text-sm font-medium text-gray-900">
                                  #{doc.queue_position}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-3">
                                    <FileText className="w-5 h-5 text-gray-400" />
                                    <div>
                                      <div className="font-medium text-gray-900">{doc.original_name}</div>
                                      <div className="text-sm text-gray-500">{doc.file_type}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-600">
                                  {doc.client_name}
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-600">
                                  {doc.company_name}
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-600">
                                  {doc.project_name}
                                </td>
                                <td className="py-3 px-4">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                    {doc.classification}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-600">
                                  {formatFileSize(doc.file_size)}
                                </td>
                                <td className="py-3 px-4">
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getPriorityColor(doc.priority)}`}>
                                    {getPriorityText(doc.priority)}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2">
                                    {getStatusIconComponent(doc.status)}
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(doc.status)}`}>
                                      {getStatusText(doc.status)}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  {editingDocument === doc.id ? (
                                    <div className="flex items-center space-x-2">
                                      <select
                                        value={documentPlatforms[doc.id] || doc.platform_target}
                                        onChange={(e) => setDocumentPlatforms(prev => ({ ...prev, [doc.id]: e.target.value }))}
                                        className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-1 focus:ring-purple-500"
                                      >
                                        {platformOptions.map(platform => (
                                          <option key={platform.id} value={platform.id}>
                                            {platform.name}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        onClick={() => handleSavePlatformChange(doc.id)}
                                        className="p-1 text-green-600 hover:text-green-700"
                                        title="Guardar cambio"
                                      >
                                        <CheckCircle className="w-3 h-3" />
                                      </button>
                                      <button
                                        onClick={() => handleCancelPlatformEdit(doc.id)}
                                        className="p-1 text-gray-400 hover:text-gray-600"
                                        title="Cancelar"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center space-x-2">
                                      {(() => {
                                        const platform = platformOptions.find(p => p.id === doc.platform_target);
                                        const PlatformIcon = platform?.icon || Globe;
                                        const bgColor = platform?.id === 'nalanda' ? 'bg-blue-100' : 
                                                       platform?.id === 'ctaima' ? 'bg-green-100' : 
                                                       platform?.id === 'ecoordina' ? 'bg-purple-100' : 'bg-gray-100';
                                        const textColor = platform?.id === 'nalanda' ? 'text-blue-800' : 
                                                         platform?.id === 'ctaima' ? 'text-green-800' : 
                                                         platform?.id === 'ecoordina' ? 'text-purple-800' : 'text-gray-800';
                                        const iconColor = platform?.id === 'nalanda' ? 'text-blue-600' : 
                                                         platform?.id === 'ctaima' ? 'text-green-600' : 
                                                         platform?.id === 'ecoordina' ? 'text-purple-600' : 'text-gray-600';
                                        
                                        return (
                                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border-2 ${bgColor} ${textColor} ${
                                            platform?.id === 'nalanda' ? 'border-blue-300' : 
                                            platform?.id === 'ctaima' ? 'border-green-300' : 
                                            platform?.id === 'ecoordina' ? 'border-purple-300' : 'border-gray-300'
                                          }`}>
                                            <PlatformIcon className={`w-3.5 h-3.5 ${iconColor}`} />
                                            {platform?.name || doc.platform_target}
                                          </span>
                                        );
                                      })()}
                                      <button
                                        onClick={() => handleEditDocumentPlatform(doc.id, doc.platform_target)}
                                        className="p-1 text-gray-400 hover:text-purple-600"
                                        title="Cambiar plataforma de destino"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex flex-col">
                                    <span className="text-sm font-medium text-gray-900">
                                      {new Date(doc.created_at).toLocaleDateString('es-ES', { 
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                      })}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                      {new Date(doc.created_at).toLocaleTimeString('es-ES', { 
                                        hour: '2-digit', 
                                        minute: '2-digit' 
                                      })}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex flex-col">
                                    <span className={`text-sm font-medium ${
                                      isOverdue ? 'text-red-600' : 'text-gray-600'
                                    }`}>
                                      {calculateQueueTime(doc.created_at)}
                                    </span>
                                    {isOverdue && (
                                      <div className="flex items-center gap-1 mt-1">
                                        <AlertTriangle className="w-3 h-3 text-red-600" />
                                        <span className="text-xs font-bold text-red-600">
                                          +4 horas
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleViewDocument(doc.id, doc.original_name);
                                      }}
                                      className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                      title="Ver documento en nueva pestaña"
                                      type="button"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleDownloadDocument(doc.id, doc.original_name);
                                      }}
                                      className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                      title="Descargar documento"
                                      type="button"
                                    >
                                      <Download className="w-4 h-4" />
                                    </button>
                                    
                                    {doc.status === 'queued' && (
                                      <button
                                        onClick={() => handleUpdateDocumentStatus(doc.id, 'in_progress', doc.platform_target)}
                                        className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                        title="Marcar como procesando"
                                      >
                                        <Upload className="w-4 h-4" />
                                      </button>
                                    )}
                                    
                                    {doc.status === 'in_progress' && (
                                      <button
                                        onClick={() => handleUpdateDocumentStatus(doc.id, 'uploaded', doc.platform_target)}
                                        className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                                        title="Marcar como subido"
                                      >
                                        <CheckCircle className="w-4 h-4" />
                                      </button>
                                    )}
                                    
                                    {doc.status === 'uploaded' && (
                                      <button
                                        onClick={() => {
                                          setConfirmModal({
                                            isOpen: true,
                                            title: '✅ Validar Documento y Notificar Cliente',
                                            message: 'Esta acción VALIDARÁ el documento y notificará al cliente. El archivo será eliminado cumpliendo con LOPD/RGPD.',
                                            type: 'warning',
                                            emoji: '✅',
                                            details: [
                                              '📧 Se notificará al cliente que su documento ha sido validado',
                                              '📄 El documento será eliminado de la tabla "documentos"',
                                              '🗄️ El registro se eliminará de la cola de procesamiento',
                                              '💾 El archivo físico se eliminará del almacenamiento de forma segura',
                                              '📋 Los registros de auditoría se preservarán (cumplimiento LOPD)',
                                              '🇪🇸 Cumple con LOPD y RGPD - Eliminación segura de datos personales',
                                              '⚠️ Esta acción es IRREVERSIBLE'
                                            ],
                                            confirmText: 'Sí, Validar y Eliminar',
                                            cancelText: 'Cancelar',
                                            onConfirm: () => handleUpdateDocumentStatus(doc.id, 'validated', doc.platform_target)
                                          });
                                        }}
                                        className="p-1 text-gray-400 hover:text-emerald-600 transition-colors"
                                        title="✅ Validar documento - Notifica al cliente y elimina de forma segura (LOPD)"
                                      >
                                        <Target className="w-4 h-4" />
                                      </button>
                                    )}
                                    
                                    <button
                                      onClick={() => {
                                        setErrorModal({
                                          isOpen: true,
                                          documentId: doc.id,
                                          documentName: doc.original_name,
                                          platformTarget: doc.platform_target
                                        });
                                        setErrorReason('Documento corrupto o ilegible');
                                      }}
                                      className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                                      title="❌ Marcar como error - Notifica al cliente que debe volver a subir"
                                    >
                                      <XCircle className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Vista por Clientes */}
      {activeTab === 'clients' && (
        <div className="space-y-6">
          {clientGroups.map((client) => (
            <div key={client.client_id} className="bg-white rounded-lg border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <User className="w-6 h-6 text-blue-600 mr-3" />
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{client.client_name}</h3>
                      <p className="text-sm text-gray-600">{client.client_email}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <button
                      onClick={() => handleViewCredentials(client)}
                      className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm flex items-center"
                    >
                      <Key className="w-4 h-4 mr-2" />
                      Ver Credenciales
                    </button>
                    <div className="text-right">
                    <div className="text-2xl font-bold text-purple-600">{client.total_documents}</div>
                    <div className="text-sm text-gray-600">Documentos</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6">
                {client.companies.map((company) => (
                  <div key={company.company_id} className="mb-6 last:mb-0">
                    <div className="flex items-center mb-4">
                      <Building2 className="w-5 h-5 text-green-600 mr-2" />
                      <h4 className="font-semibold text-gray-900">{company.company_name}</h4>
                      <span className="ml-2 bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs">
                        {company.total_documents} docs
                      </span>
                    </div>

                    <div className="space-y-3">
                      {company.projects.map((project) => (
                        <div key={project.project_id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center">
                              <FolderOpen className="w-4 h-4 text-purple-600 mr-2" />
                              <span className="font-medium text-gray-900">{project.project_name}</span>
                            </div>
                            <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-xs">
                              {project.total_documents} documentos
                            </span>
                          </div>

                          {project.documents.length > 0 && (
                            <div className="space-y-2">
                              {project.documents.map((doc) => (
                                <div key={doc.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <FileText className="w-4 h-4 text-gray-400 mr-2 flex-shrink-0" />
                                    <span className="text-sm text-gray-900 truncate">{doc.original_name}</span>
                                    <span className="text-xs text-gray-500 flex-shrink-0" title={`Subido el ${new Date(doc.created_at).toLocaleString('es-ES', { 
                                      year: 'numeric', 
                                      month: '2-digit', 
                                      day: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}`}>
                                      📅 {new Date(doc.created_at).toLocaleDateString('es-ES', { 
                                        year: 'numeric', 
                                        month: 'short', 
                                        day: 'numeric' 
                                      })}
                                    </span>
                                    {(() => {
                                      const platform = platformOptions.find(p => p.id === doc.platform_target);
                                      const PlatformIcon = platform?.icon || Globe;
                                      const bgColor = platform?.id === 'nalanda' ? 'bg-blue-100' : 
                                                     platform?.id === 'ctaima' ? 'bg-green-100' : 
                                                     platform?.id === 'ecoordina' ? 'bg-purple-100' : 'bg-gray-100';
                                      const textColor = platform?.id === 'nalanda' ? 'text-blue-800' : 
                                                       platform?.id === 'ctaima' ? 'text-green-800' : 
                                                       platform?.id === 'ecoordina' ? 'text-purple-800' : 'text-gray-800';
                                      const iconColor = platform?.id === 'nalanda' ? 'text-blue-600' : 
                                                       platform?.id === 'ctaima' ? 'text-green-600' : 
                                                       platform?.id === 'ecoordina' ? 'text-purple-600' : 'text-gray-600';
                                      const borderColor = platform?.id === 'nalanda' ? 'border-blue-300' : 
                                                         platform?.id === 'ctaima' ? 'border-green-300' : 
                                                         platform?.id === 'ecoordina' ? 'border-purple-300' : 'border-gray-300';
                                      
                                      return (
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border-2 flex-shrink-0 ${bgColor} ${textColor} ${borderColor}`}
                                              title={`Plataforma de destino: ${platform?.name || doc.platform_target}`}>
                                          <PlatformIcon className={`w-3 h-3 ${iconColor}`} />
                                          {platform?.name || doc.platform_target}
                                        </span>
                                      );
                                    })()}
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(doc.status)}`}>
                                      {getStatusText(doc.status)}
                                    </span>
                                    <button
                                      onClick={() => handleDownloadDocument(doc.id, doc.original_name)}
                                      className="p-1 text-gray-400 hover:text-blue-600"
                                      title="Descargar documento"
                                    >
                                      <Download className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Sesiones de Trabajo */}
      {activeTab === 'sessions' && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Sesiones de Trabajo</h3>
            {!currentSession && (
              <button
                onClick={async () => {
                  const sessionId = await manualManagementService.startUploadSession(user?.id || 'admin');
                  if (sessionId) {
                    setCurrentSession({
                      id: sessionId,
                      admin_user_id: user?.id || 'admin',
                      session_start: new Date().toISOString(),
                      documents_processed: 0,
                      documents_uploaded: 0,
                      documents_with_errors: 0,
                      session_notes: '',
                      session_status: 'active'
                    });
                  }
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center"
              >
                <Play className="w-4 h-4 mr-2" />
                Iniciar Sesión
              </button>
            )}
          </div>

          {currentSession ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-green-800">Sesión Activa</h4>
                    <p className="text-sm text-green-700">
                      Iniciada: {new Date(currentSession.session_start).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCurrentSession(prev => prev ? { ...prev, session_status: 'paused' } : null)}
                      className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-2 rounded-lg text-sm"
                    >
                      <Pause className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleEndSession}
                      className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm"
                    >
                      Finalizar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{currentSession.documents_processed}</div>
                    <div className="text-sm text-green-700">Procesados</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{currentSession.documents_uploaded}</div>
                    <div className="text-sm text-green-700">Subidos</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">{currentSession.documents_with_errors}</div>
                    <div className="text-sm text-green-700">Errores</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <Activity className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No hay sesión activa</p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Credenciales */}
      {activeTab === 'credentials' && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">Credenciales de Plataformas</h3>
          <div className="space-y-4">
            {clientGroups.map((client) => (
              <div key={client.client_id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="font-semibold text-gray-900">{client.client_name}</h4>
                    <p className="text-sm text-gray-600">{client.client_email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                      {client.platform_credentials.length} plataformas
                    </span>
                    <button
                      onClick={() => handleViewCredentials(client)}
                      className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded-lg text-xs flex items-center"
                    >
                      <Key className="w-3 h-3 mr-1" />
                      Ver Credenciales
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {client.platform_credentials.map((credential) => (
                    <div key={credential.id} className="border border-gray-200 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <Globe className="w-4 h-4 text-purple-600 mr-2" />
                          <span className="font-medium text-gray-900 capitalize">{credential.platform_type}</span>
                        </div>
                        <span className={`w-2 h-2 rounded-full ${
                          credential.is_active ? 'bg-green-500' : 'bg-red-500'
                        }`}></span>
                      </div>
                      <div className="text-sm text-gray-600">
                        <div>Usuario: {credential.username}</div>
                        <div>Estado: {credential.validation_status}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-center py-4">
                  <p className="text-sm text-gray-600 mb-2">
                    {client.platform_credentials.length} plataforma(s) configurada(s)
                  </p>
                  <p className="text-xs text-gray-500">
                    Haz clic en "Ver Credenciales" para acceder a las credenciales operativas
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 bg-purple-50 border border-purple-200 rounded-lg p-4">
            <h4 className="font-semibold text-purple-800 mb-2">Flujo de Trabajo Manual</h4>
            <div className="text-sm text-purple-700 space-y-1">
              <div>• 📋 Cliente sube documentos a través del portal</div>
              <div>• ⏳ Documentos entran en cola FIFO por prioridad</div>
              <div>• 👨‍💼 Administrador procesa documentos manualmente</div>
              <div>• 🎯 Administrador sube a plataformas CAE (Nalanda, CTAIMA, Ecoordina)</div>
              <div>• ✅ Documento queda validado y disponible en plataforma destino</div>
              <div className="mt-2 pt-2 border-t border-purple-300">
                <div className="font-medium text-purple-800">Estados disponibles:</div>
                <div>• ⏳ Pendiente • 🔄 Subiendo • ✅ Subido • 🎯 Validado • ❌ Error • ⚠️ Corrupto</div>
              </div>
              <div className="mt-3 pt-3 border-t border-purple-300">
                <div className="font-semibold text-red-700 mb-1">⚠️ IMPORTANTE - Política de Eliminación:</div>
                <div className="bg-red-50 border border-red-200 rounded p-2 text-red-800">
                  Al marcar un documento como <strong>"Validado"</strong>, se ELIMINARÁ automáticamente:
                  <ul className="list-disc ml-5 mt-1">
                    <li>El archivo físico del servidor</li>
                    <li>El registro de la base de datos</li>
                    <li>Se creará un log de auditoría permanente</li>
                    <li>El archivo quedará inaccesible para todos</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Credentials Modal */}
      {showCredentialsModal && selectedClientForCredentials && (
        <PlatformCredentialsModal
          isOpen={showCredentialsModal}
          onClose={() => {
            setShowCredentialsModal(false);
            setSelectedClientForCredentials(null);
          }}
          client={selectedClientForCredentials}
        />
      )}

      {/* Confirm Modal - Centralized */}
      {/* Error Modal - Custom modal for marking documents as error */}
      {errorModal.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start mb-4">
                <div className="flex-shrink-0">
                  <XCircle className="h-12 w-12 text-red-600" />
                </div>
                <div className="ml-4 flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    ❌ Marcar Documento como ERROR
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Documento: <span className="font-semibold">{errorModal.documentName}</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setErrorModal({ isOpen: false, documentId: '', documentName: '', platformTarget: '' });
                    setErrorReason('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="mb-6">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                  <p className="text-red-900 font-medium mb-2">⚠️ Esta acción realizará lo siguiente:</p>
                  <ul className="text-red-800 text-sm space-y-1 ml-4">
                    <li>• 📧 El cliente será notificado del error</li>
                    <li>• ❌ El documento se marcará como ERROR en el panel del cliente</li>
                    <li>• 🗑️ El documento desaparecerá de la cola del administrador</li>
                    <li>• 📋 Se solicitará al cliente que vuelva a subir el documento</li>
                    <li>• 📝 Se registrará en auditoría</li>
                  </ul>
                </div>

                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Razón del error <span className="text-red-600">*</span>
                </label>
                <textarea
                  value={errorReason}
                  onChange={(e) => setErrorReason(e.target.value)}
                  placeholder="Explique por qué el documento presenta un error..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  rows={4}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Esta razón será visible para el cliente en la notificación
                </p>
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => {
                    setErrorModal({ isOpen: false, documentId: '', documentName: '', platformTarget: '' });
                    setErrorReason('');
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    if (errorReason.trim()) {
                      await handleUpdateDocumentStatus(
                        errorModal.documentId,
                        'error',
                        errorModal.platformTarget,
                        errorReason.trim()
                      );
                      setErrorModal({ isOpen: false, documentId: '', documentName: '', platformTarget: '' });
                      setErrorReason('');
                    } else {
                      await showAlert('Por favor, proporcione una razón del error', 'warning');
                    }
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                  disabled={!errorReason.trim()}
                >
                  Marcar como Error y Notificar Cliente
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
        emoji={confirmModal.emoji}
        details={confirmModal.details}
        confirmText={confirmModal.confirmText}
        cancelText={confirmModal.cancelText}
      />
    </div>
  );
}