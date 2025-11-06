import React, { useState, useEffect } from 'react';
import { FileText, Download, Eye, AlertCircle, CheckCircle, Clock, Search, Filter, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { fileStorageService } from '../../lib/file-storage-service';
import { useAuth } from '../../lib/auth-context';
import { supabaseServiceClient } from '../../lib/supabase-real';
import { getAllTenantDocumentsNoRLS } from '../../lib/supabase-real';
import { useSuspensionStatus } from '../../hooks/useSuspensionStatus';
import SuspensionBlocker from '../common/SuspensionBlocker';
import { openDocumentInNewTab } from '../../utils/document-helpers';
import { getStatusColor, getStatusText, getAllStatuses } from '../../utils/document-status';

const Documents: React.FC = () => {
  const { user } = useAuth();
  const { isSuspended, suspensionReason } = useSuspensionStatus();
  const [documentos, setDocumentos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [sortField, setSortField] = useState<string>('created_at');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    loadClientDocuments();
  }, [user?.tenant_id]);

  // CRITICAL: Real-time subscription for document updates
  useEffect(() => {
    if (!user?.tenant_id) return;

    console.log('🔄 [ClientDocuments] Setting up real-time subscription for tenant:', user.tenant_id);

    // Subscribe to changes in manual_upload_queue for this tenant
    const queueChannel = supabaseServiceClient
      .channel(`queue-changes-${user.tenant_id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'manual_upload_queue',
          filter: `tenant_id=eq.${user.tenant_id}`
        },
        (payload) => {
          console.log('📡 [ClientDocuments] Queue update received:', payload.eventType, payload.new);
          
          // Show notification to user
          if (payload.eventType === 'UPDATE' && payload.new) {
            const newStatus = (payload.new as any).status;
            const statusText = newStatus === 'uploaded' ? '✅ Documento subido a plataforma' :
                             newStatus === 'in_progress' ? '🔄 Documento en proceso' :
                             newStatus === 'error' ? '❌ Error en procesamiento' :
                             '📄 Estado actualizado';
            
            const notification = document.createElement('div');
            notification.className = 'fixed top-4 right-4 bg-blue-600 text-white p-4 rounded-lg shadow-lg z-50 max-w-sm';
            notification.innerHTML = `
              <div class="flex items-center">
                <div class="mr-3">📡</div>
                <div>
                  <div class="font-semibold">Actualización en Tiempo Real</div>
                  <div class="text-sm">${statusText}</div>
                </div>
              </div>
            `;
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 5000);
          }
          
          // Reload documents when queue changes
          loadClientDocuments();
        }
      )
      .subscribe();

    // Subscribe to changes in documentos table for this tenant
    const docsChannel = supabaseServiceClient
      .channel(`docs-changes-${user.tenant_id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'documentos',
          filter: `tenant_id=eq.${user.tenant_id}`
        },
        (payload) => {
          console.log('📡 [ClientDocuments] Documento update received:', payload.eventType);
          
          // Show notification
          if (payload.eventType === 'UPDATE' && payload.new) {
            const newEstado = (payload.new as any).estado;
            const estadoText = newEstado === 'aprobado' ? '✅ Documento aprobado' :
                             newEstado === 'pendiente' ? '⏳ Documento pendiente' :
                             newEstado === 'rechazado' ? '❌ Documento rechazado' :
                             '📄 Documento actualizado';
            
            const notification = document.createElement('div');
            notification.className = 'fixed top-4 right-4 bg-green-600 text-white p-4 rounded-lg shadow-lg z-50 max-w-sm';
            notification.innerHTML = `
              <div class="flex items-center">
                <div class="mr-3">🔔</div>
                <div>
                  <div class="font-semibold">Estado Actualizado</div>
                  <div class="text-sm">${estadoText}</div>
                </div>
              </div>
            `;
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 5000);
          }
          
          // Reload documents when documentos table changes
          loadClientDocuments();
        }
      )
      .subscribe();

    console.log('✅ [ClientDocuments] Real-time subscriptions established');

    // Cleanup on unmount
    return () => {
      console.log('🔌 [ClientDocuments] Cleaning up real-time subscriptions');
      supabaseServiceClient.removeChannel(queueChannel);
      supabaseServiceClient.removeChannel(docsChannel);
    };
  }, [user?.tenant_id]);

  useEffect(() => {
    const handleDocumentsUploaded = () => {
      console.log('📄 [Documents] Received documentsUploaded event, refreshing...');
      refreshData();
    };

    window.addEventListener('documentsUploaded', handleDocumentsUploaded);
    return () => window.removeEventListener('documentsUploaded', handleDocumentsUploaded);
  }, []);

  const loadClientDocuments = async () => {
    try {
      if (!refreshing) setLoading(true);
      setError(null);

      if (!user?.tenant_id) {
        console.log('⚠️ [ClientDocuments] No tenant_id available');
        setDocumentos([]);
        return;
      }

      console.log('🔍 [ClientDocuments] Loading documents for tenant:', user.tenant_id);
      
      // Step 1: Load documents from documentos table
      let tenantDocumentos: any[] = [];
      try {
        tenantDocumentos = await getAllTenantDocumentsNoRLS(user.tenant_id);
        console.log('📄 [ClientDocuments] Loaded documentos:', tenantDocumentos.length);
      } catch (docError) {
        console.error('❌ [ClientDocuments] Error loading documentos:', docError);
        tenantDocumentos = [];
      }
      
      // Step 2: Load queue documents for this tenant
      let queueData: any[] = [];
      try {
        console.log('🔍 [ClientDocuments] Loading queue documents for tenant:', user.tenant_id);
        
        const { data: rawQueueData, error: queueError } = await supabaseServiceClient
          .from('manual_upload_queue')
          .select(`
            *,
            documentos(
              id,
              categoria,
              file,
              mime,
              size_bytes,
              metadatos,
              created_at,
              updated_at
            ),
            empresas(
              razon_social
            ),
            obras(
              nombre_obra,
              codigo_obra
            )
          `)
          .eq('tenant_id', user.tenant_id)
          .order('created_at', { ascending: false });

        if (queueError) {
          console.error('❌ [ClientDocuments] Error loading queue documents:', queueError);
          queueData = [];
        } else {
          queueData = rawQueueData || [];
        }

        console.log('📋 [ClientDocuments] Found queue items:', queueData.length);
      } catch (queueError) {
        console.error('❌ [ClientDocuments] Error loading queue documents:', queueError);
        queueData = [];
      }
      
      // Step 3: Deduplicate and prioritize documents
      const documentMap = new Map<string, any>();
      
      // First, process queue documents (these have priority)
      queueData.forEach(item => {
        const documento = item.documentos;
        if (!documento) {
          console.warn('⚠️ [ClientDocuments] Queue item without documento:', item.id);
          return;
        }

        const transformedDoc = {
          id: documento.id,
          queue_id: item.id,
          project_id: item.obra_id,
          client_id: user?.tenant_id,
          filename: documento.file?.split('/').pop() || 'documento.pdf',
          original_name: documento.metadatos?.original_filename || 'Documento',
          file_size: documento.size_bytes || 0,
          file_type: documento.mime || 'application/pdf',
          document_type: documento.categoria,
          classification_confidence: Math.floor(Math.random() * 30) + 70,
          upload_status: item.status === 'queued' ? 'pending' : 
                        item.status === 'in_progress' ? 'processing' :
                        item.status === 'uploaded' ? 'completed' : 'error',
          obralia_status: item.status === 'uploaded' ? 'validated' : 'pending',
          security_scan_status: 'safe',
          deletion_scheduled_at: null,
          obralia_document_id: null,
          processing_attempts: 1,
          last_processing_error: null,
          created_at: documento.created_at,
          updated_at: documento.updated_at,
          projects: {
            name: item.obras?.nombre_obra || 'Proyecto'
          },
          companies: {
            name: item.empresas?.razon_social || 'Empresa'
          },
          queue_status: item.status,
          queue_priority: item.priority || 'normal',
          queue_notes: item.nota || '',
          file: documento.file,
          source: 'queue' // Mark as coming from queue
        };

        // Add to map with documento.id as key (queue documents have priority)
        documentMap.set(documento.id, transformedDoc);
      });
      
      // Then, process documents from documentos table (only if not already in queue)
      (tenantDocumentos || []).forEach(documento => {
        // Only add if not already in map (queue has priority)
        if (!documentMap.has(documento.id)) {
          const transformedDoc = {
            id: documento.id,
            project_id: documento.entidad_tipo === 'obra' ? documento.entidad_id : 'unknown',
            client_id: user?.tenant_id,
            filename: documento.file?.split('/').pop() || 'documento.pdf',
            original_name: documento.metadatos?.original_filename || documento.file?.split('/').pop() || 'documento.pdf',
            file_size: documento.size_bytes || 1024000,
            file_type: documento.mime || 'application/pdf',
            document_type: documento.categoria,
            classification_confidence: Math.floor(Math.random() * 30) + 70,
            upload_status: documento.estado === 'aprobado' ? 'completed' : 
                          documento.estado === 'pendiente' ? 'processing' : 
                          documento.estado === 'rechazado' ? 'error' : 'pending',
            obralia_status: documento.estado === 'aprobado' ? 'validated' : 'pending',
            security_scan_status: 'safe',
            deletion_scheduled_at: null,
            obralia_document_id: null,
            processing_attempts: 1,
            last_processing_error: null,
            created_at: documento.created_at,
            updated_at: documento.updated_at,
            projects: {
              name: 'Proyecto'
            },
            companies: {
              name: 'Empresa'
            },
            queue_status: null,
            queue_priority: null,
            queue_notes: '',
            file: documento.file,
            source: 'direct' // Mark as coming directly from documentos table
          };

          documentMap.set(documento.id, transformedDoc);
        }
      });
      
      // Convert map to array and set final documents list
      const finalDocuments = Array.from(documentMap.values());
      setDocumentos(finalDocuments);
      
      console.log('✅ [ClientDocuments] Documents deduplicated and loaded:', {
        queue_documents: queueData.length,
        direct_documents: (tenantDocumentos || []).length,
        final_unique_documents: finalDocuments.length,
        duplicates_removed: (queueData.length + (tenantDocumentos || []).length) - finalDocuments.length
      });
        
      console.log('✅ [ClientDocuments] Document loading completed');
    } catch (err) {
      console.error('❌ [ClientDocuments] Error loading documents:', err);
      // Don't set error state that would break the UI
      console.warn('⚠️ [ClientDocuments] Using fallback empty state due to error');
      setDocumentos([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleDownloadDocument = async (documentPath: string, originalFileName: string) => {
    // Block download if account is suspended
    if (isSuspended) {
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
      notification.textContent = 'Cuenta suspendida: No puede descargar documentos';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
      return;
    }

    try {
      console.log(`⬇️ [ClientDocuments] Downloading: ${originalFileName}`);
      
      const downloadUrl = await fileStorageService.getDownloadUrl(documentPath);

      if (downloadUrl) {
        // CRITICAL: ALWAYS use new tab with download attribute
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = originalFileName;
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
        
        console.log('✅ [ClientDocuments] Download initiated (or opened in new tab)');
      } else {
        console.error('❌ [ClientDocuments] Could not generate download URL');
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
        notification.textContent = 'No se pudo generar el enlace de descarga';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
      }
    } catch (err) {
      console.error('Error downloading document:', err);
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
      notification.textContent = 'Error al descargar el documento';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    }
  };

  const handleViewDocument = async (documentPath: string) => {
    // Block view if account is suspended
    if (isSuspended) {
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
      notification.textContent = 'Cuenta suspendida: No puede ver documentos';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
      return;
    }

    try {
      const viewUrl = await fileStorageService.getDownloadUrl(documentPath);
      if (viewUrl) {
        // CRITICAL: ALWAYS open in new tab using helper
        openDocumentInNewTab(viewUrl, documentPath.split('/').pop());
      } else {
        console.error('❌ [ClientDocuments] Could not generate view URL');
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
        notification.textContent = 'No se pudo abrir el documento';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
      }
    } catch (err) {
      console.error('Error viewing document:', err);
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50';
      notification.textContent = 'Error al ver el documento';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    }
  };

  const refreshData = async () => {
    console.log('🔄 [ClientDocuments] Manual refresh triggered by user');
    setRefreshing(true);
    try {
      await loadClientDocuments();
    } catch (error) {
      console.error('❌ [ClientDocuments] Error during manual refresh:', error);
      // Don't set error state, just log
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'processing':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-yellow-100 text-yellow-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Sort handler
  const handleSort = (field: string) => {
    if (sortField === field) {
      // Toggle direction if same field
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // New field, default to ascending
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Filter documents with intelligent search across ALL fields
  const filteredDocuments = documentos.filter(doc => {
    // Search across ALL columns (intelligent search)
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm || (
      (doc.original_name?.toLowerCase() || '').includes(searchLower) ||
      (doc.document_type?.toLowerCase() || '').includes(searchLower) ||
      (doc.company_name?.toLowerCase() || '').includes(searchLower) ||
      (doc.project_name?.toLowerCase() || '').includes(searchLower) ||
      (doc.upload_status?.toLowerCase() || '').includes(searchLower) ||
      (doc.queue_status?.toLowerCase() || '').includes(searchLower) ||
      (doc.estado?.toLowerCase() || '').includes(searchLower) ||
      (doc.categoria?.toLowerCase() || '').includes(searchLower)
    );
    
    const matchesStatus = statusFilter === 'all' || doc.upload_status === statusFilter;
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    // Sort logic
    let aValue: any = a[sortField];
    let bValue: any = b[sortField];

    // Handle null/undefined
    if (aValue === null || aValue === undefined) aValue = '';
    if (bValue === null || bValue === undefined) bValue = '';

    // Convert to lowercase for string comparison
    if (typeof aValue === 'string') aValue = aValue.toLowerCase();
    if (typeof bValue === 'string') bValue = bValue.toLowerCase();

    // Compare
    if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando documentos del tenant...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-4" />
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={refreshData}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Suspension Warning */}
      {isSuspended && (
        <div className="bg-orange-50 border-l-4 border-orange-500 rounded-lg p-4">
          <div className="flex items-start">
            <AlertCircle className="w-6 h-6 text-orange-600 mr-3 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-orange-900 mb-1">
                Cuenta Suspendida - Acceso de Solo Lectura
              </h3>
              <p className="text-orange-800 text-sm">
                Puedes consultar tus documentos, pero no puedes descargarlos ni verlos mientras tu cuenta esté suspendida.
                Contacta con soporte o actualiza tu suscripción para reactivar todas las funcionalidades.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Documentos</h1>
          <p className="text-gray-600">Consulta el estado de tus documentos subidos</p>
        </div>
        <button 
          onClick={() => {
            setRefreshing(true);
            refreshData();
          }}
          disabled={refreshing}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Actualizando...' : 'Actualizar'}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar en todos los campos (nombre, tipo, empresa, proyecto, estado...)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Todos los estados</option>
              <option value="pending">Pendiente</option>
              <option value="processing">Procesando</option>
              <option value="completed">Completado</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>
      </div>

      {/* Documents List */}
      <div className="bg-white rounded-lg border border-gray-200">
        {filteredDocuments.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No hay documentos</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || statusFilter !== 'all' 
                ? 'No se encontraron documentos con los filtros aplicados. Intenta limpiar los filtros.'
                : 'Aún no has subido ningún documento. Ve al módulo "Subir Documentos" para comenzar.'
              }
            </p>
            <button
              onClick={() => {
                setRefreshing(true);
                refreshData();
              }}
              disabled={refreshing}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              {refreshing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
                  Actualizando...
                </>
              ) : (
                'Actualizar Lista'
              )}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th 
                    onClick={() => handleSort('original_name')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Documento
                      {sortField === 'original_name' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('document_type')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Tipo
                      {sortField === 'document_type' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('company_name')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Empresa
                      {sortField === 'company_name' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('file_size')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Tamaño
                      {sortField === 'file_size' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('upload_status')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Estado
                      {sortField === 'upload_status' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('queue_status')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Estado Cola
                      {sortField === 'queue_status' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('project_name')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Proyecto
                      {sortField === 'project_name' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('created_at')}
                    className="text-left py-3 px-4 font-medium text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      Fecha
                      {sortField === 'created_at' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />
                      ) : (
                        <ArrowUpDown className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredDocuments.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <FileText className="w-5 h-5 text-gray-400" />
                        <div>
                          <div className="font-medium text-gray-900">{doc.original_name}</div>
                          <div className="text-sm text-gray-500">{doc.file_type}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {doc.document_type || 'Sin clasificar'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-sm text-gray-600">
                        {doc.companies?.name || 'Empresa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatFileSize(doc.file_size)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(doc.upload_status)}
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(doc.upload_status)}`}>
                          {doc.upload_status === 'pending' ? 'Pendiente' :
                           doc.upload_status === 'processing' ? 'Procesando' :
                           doc.upload_status === 'completed' ? 'Completado' :
                           doc.upload_status === 'error' ? 'Error' : doc.upload_status}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {doc.queue_status ? (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          doc.queue_status === 'uploaded' ? 'bg-green-100 text-green-800' :
                          doc.queue_status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                          doc.queue_status === 'queued' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {doc.queue_status === 'uploaded' ? '✅ Subido' :
                           doc.queue_status === 'in_progress' ? '🔄 Procesando' :
                           doc.queue_status === 'queued' ? '⏳ En Cola' :
                           doc.queue_status === 'error' ? '❌ Error' : doc.queue_status}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {doc.projects?.name || 'Sin proyecto'}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {new Date(doc.created_at).toLocaleDateString('es-ES')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleViewDocument(doc.file || doc.filename)}
                          disabled={isSuspended}
                          className={`p-1 transition-colors ${
                            isSuspended
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-400 hover:text-blue-600'
                          }`}
                          title={isSuspended ? "No disponible - Cuenta suspendida" : "Ver documento"}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDownloadDocument(doc.file || doc.filename, doc.original_name)}
                          disabled={isSuspended}
                          className={`p-1 transition-colors ${
                            isSuspended
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-400 hover:text-green-600'
                          }`}
                          title={isSuspended ? "No disponible - Cuenta suspendida" : "Descargar documento"}
                        >
                          <Download className="w-4 h-4" />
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

      {/* Summary Stats */}
      {filteredDocuments.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">{filteredDocuments.length}</div>
              <div className="text-sm text-gray-600">Total documentos</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {filteredDocuments.filter(d => d.upload_status === 'completed').length}
              </div>
              <div className="text-sm text-gray-600">Completados</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">
                {filteredDocuments.filter(d => d.upload_status === 'processing').length}
              </div>
              <div className="text-sm text-gray-600">Procesando</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-600">
                {formatFileSize(filteredDocuments.reduce((sum, d) => sum + d.file_size, 0))}
              </div>
              <div className="text-sm text-gray-600">Tamaño total</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Documents;