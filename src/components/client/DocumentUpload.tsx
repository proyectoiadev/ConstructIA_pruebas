import React, { useState, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  AlertCircle, 
  CheckCircle, 
  Building2, 
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Plus,
  X,
  Save,
  Loader2,
  Globe,
  Target,
  Key,
  Lock
} from 'lucide-react';
import {
  getTenantEmpresas,
  getEmpresaObras,
  createEmpresa,
  createObra,
  getCurrentUserTenant,
  logAuditoria,
  DEV_TENANT_ID,
  DEV_ADMIN_USER_ID,
  supabaseServiceClient
} from '../../lib/supabase-real';
import { useAuth } from '../../lib/auth-context';
import { manualManagementService } from '../../lib/manual-management-service';
import PlatformCredentialsManager from './PlatformCredentialsManager';
import { useSuspensionStatus } from '../../hooks/useSuspensionStatus';
import SuspensionBlocker from '../common/SuspensionBlocker';
import ConfirmModal from '../common/ConfirmModal';
import { useModal } from '../../hooks/useModal';
import { StorageTokensService } from '../../lib/storage-tokens-service';

interface Empresa {
  id: string;
  razon_social: string;
  cif: string;
  direccion?: string;
  contacto_email?: string;
}

interface Obra {
  id: string;
  nombre_obra: string;
  codigo_obra: string;
  empresa_id: string;
  direccion?: string;
  cliente_final?: string;
}

interface SelectedFile {
  file: File;
  id: string;
  preview?: string;
}

interface PlatformOption {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: React.ElementType;
}
interface HierarchicalSelectorProps {
  onSelectionChange: (empresaId: string | null, obraId: string | null, empresa?: Empresa, obra?: Obra) => void;
  selectedEmpresa: string | null;
  selectedObra: string | null;
}

function HierarchicalSelector({ onSelectionChange, selectedEmpresa, selectedObra }: HierarchicalSelectorProps) {
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [obras, setObras] = useState<{ [empresaId: string]: Obra[] }>({});
  const [expandedEmpresas, setExpandedEmpresas] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateEmpresa, setShowCreateEmpresa] = useState(false);
  const [showCreateObra, setShowCreateObra] = useState(false);
  const { user } = useAuth();
  const [newEmpresa, setNewEmpresa] = useState({
    razon_social: '',
    cif: '',
    direccion: '',
    contacto_email: ''
  });
  const [newObra, setNewObra] = useState({
    nombre_obra: '',
    codigo_obra: '',
    direccion: '',
    cliente_final: ''
  });

  useEffect(() => {
    loadEmpresas();
  }, []);

  const loadEmpresas = async () => {
    try {
      setLoading(true);
      const tenantId = user?.tenant_id || DEV_TENANT_ID;
      const empresasData = await getTenantEmpresas(tenantId);
      setEmpresas(empresasData);
    } catch (error) {
      console.error('Error loading empresas:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadObras = async (empresaId: string) => {
    try {
      const tenantId = user?.tenant_id || DEV_TENANT_ID;
      const obrasData = await getEmpresaObras(empresaId, tenantId);
      setObras(prev => ({ ...prev, [empresaId]: obrasData }));
    } catch (error) {
      console.error('Error loading obras:', error);
    }
  };

  const toggleEmpresa = async (empresaId: string) => {
    if (expandedEmpresas.includes(empresaId)) {
      setExpandedEmpresas(prev => prev.filter(id => id !== empresaId));
    } else {
      setExpandedEmpresas(prev => [...prev, empresaId]);
      if (!obras[empresaId]) {
        await loadObras(empresaId);
      }
    }
  };

  const handleCreateEmpresa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tenantId = user?.tenant_id || DEV_TENANT_ID;
      const empresa = await createEmpresa(newEmpresa, tenantId);
      setEmpresas(prev => [...prev, empresa]);
      setNewEmpresa({ razon_social: '', cif: '', direccion: '', contacto_email: '' });
      setShowCreateEmpresa(false);
      
      // Log audit event
      await logAuditoria(
        tenantId,
        user?.id || 'unknown-user',
        'empresa.created',
        'empresa',
        empresa.id,
        { razon_social: empresa.razon_social }
      );
    } catch (error) {
      console.error('Error creating empresa:', error);
      await showAlert('Error al crear empresa: ' + (error instanceof Error ? error.message : 'Error desconocido'), 'error');
    }
  };

  const handleCreateObra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpresa) return;

    try {
      const tenantId = user?.tenant_id || DEV_TENANT_ID;
      const obra = await createObra({
        ...newObra,
        empresa_id: selectedEmpresa
      }, tenantId);
      
      setObras(prev => ({
        ...prev,
        [selectedEmpresa]: [...(prev[selectedEmpresa] || []), obra]
      }));
      setNewObra({ nombre_obra: '', codigo_obra: '', direccion: '', cliente_final: '' });
      setShowCreateObra(false);
      
      // Log audit event
      await logAuditoria(
        tenantId,
        user?.id || 'unknown-user',
        'obra.created',
        'obra',
        obra.id,
        { nombre_obra: obra.nombre_obra }
      );
    } catch (error) {
      console.error('Error creating obra:', error);
      await showAlert('Error al crear obra: ' + (error instanceof Error ? error.message : 'Error desconocido'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Cargando estructura...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Seleccionar Destino</h3>
        <button
          onClick={() => setShowCreateEmpresa(true)}
          className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center"
        >
          <Plus className="w-4 h-4 mr-1" />
          Nueva Empresa
        </button>
      </div>

      {!empresas || empresas.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
          <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No hay empresas</h3>
          <p className="text-gray-600 mb-4">Crea tu primera empresa para comenzar</p>
          <button
            onClick={() => setShowCreateEmpresa(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Crear Primera Empresa
          </button>
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg">
          {empresas.map((empresa) => (
            <div key={empresa.id} className="border-b border-gray-200 last:border-b-0">
              <div 
                className={`flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 ${
                  selectedEmpresa === empresa.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                }`}
                onClick={() => {
                  onSelectionChange(empresa.id, null, empresa);
                  toggleEmpresa(empresa.id);
                }}
              >
                <div className="flex items-center space-x-3">
                  <button className="p-1">
                    {expandedEmpresas.includes(empresa.id) ? 
                      <ChevronDown className="w-4 h-4 text-gray-600" /> : 
                      <ChevronRight className="w-4 h-4 text-gray-600" />
                    }
                  </button>
                  <Building2 className="w-5 h-5 text-blue-600" />
                  <div>
                    <h4 className="font-medium text-gray-900">{empresa.razon_social}</h4>
                    <p className="text-sm text-gray-600">CIF: {empresa.cif}</p>
                  </div>
                </div>
                {selectedEmpresa === empresa.id && (
                  <CheckCircle className="w-5 h-5 text-blue-600" />
                )}
              </div>

              {expandedEmpresas.includes(empresa.id) && (
                <div className="pl-12 pb-4">
                  <div className="flex items-center justify-between mb-3">
                    <h5 className="text-sm font-medium text-gray-700">Proyectos/Obras</h5>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowCreateObra(true);
                      }}
                      className="text-green-600 hover:text-green-700 text-sm font-medium flex items-center"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Nueva Obra
                    </button>
                  </div>

                  {!obras[empresa.id] || obras[empresa.id].length === 0 ? (
                    <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-lg">
                      <FolderOpen className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600 mb-3">No hay obras en esta empresa</p>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowCreateObra(true);
                        }}
                        className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm transition-colors"
                      >
                        Crear Primera Obra
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {obras[empresa.id].map((obra) => (
                        <div
                          key={obra.id}
                          className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                            selectedObra === obra.id 
                              ? 'bg-green-100 border border-green-300' 
                              : 'bg-gray-50 hover:bg-gray-100 border border-gray-200'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectionChange(empresa.id, obra.id, empresa, obra);
                          }}
                        >
                          <div className="flex items-center space-x-3">
                            <FolderOpen className="w-4 h-4 text-green-600" />
                            <div>
                              <h6 className="font-medium text-gray-900">{obra.nombre_obra}</h6>
                              <p className="text-xs text-gray-600">{obra.codigo_obra}</p>
                            </div>
                          </div>
                          {selectedObra === obra.id && (
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Empresa Modal */}
      {showCreateEmpresa && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Nueva Empresa</h3>
              <button
                onClick={() => setShowCreateEmpresa(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateEmpresa} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Razón Social *
                </label>
                <input
                  type="text"
                  required
                  value={newEmpresa.razon_social}
                  onChange={(e) => setNewEmpresa(prev => ({ ...prev, razon_social: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Construcciones García S.L."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CIF *
                </label>
                <input
                  type="text"
                  required
                  value={newEmpresa.cif}
                  onChange={(e) => setNewEmpresa(prev => ({ ...prev, cif: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="B12345678"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={newEmpresa.direccion}
                  onChange={(e) => setNewEmpresa(prev => ({ ...prev, direccion: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Calle Construcción 123, Madrid"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email de Contacto
                </label>
                <input
                  type="email"
                  value={newEmpresa.contacto_email}
                  onChange={(e) => setNewEmpresa(prev => ({ ...prev, contacto_email: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="info@empresa.com"
                />
              </div>
              
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateEmpresa(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Save className="w-4 h-4 inline mr-1" />
                  Crear Empresa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Obra Modal */}
      {showCreateObra && selectedEmpresa && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Nueva Obra</h3>
              <button
                onClick={() => setShowCreateObra(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateObra} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre de la Obra *
                </label>
                <input
                  type="text"
                  required
                  value={newObra.nombre_obra}
                  onChange={(e) => setNewObra(prev => ({ ...prev, nombre_obra: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Edificio Residencial García"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Código de Obra *
                </label>
                <input
                  type="text"
                  required
                  value={newObra.codigo_obra}
                  onChange={(e) => setNewObra(prev => ({ ...prev, codigo_obra: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="OBRA-001"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={newObra.direccion}
                  onChange={(e) => setNewObra(prev => ({ ...prev, direccion: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Calle Nueva 789, Madrid"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cliente Final
                </label>
                <input
                  type="text"
                  value={newObra.cliente_final}
                  onChange={(e) => setNewObra(prev => ({ ...prev, cliente_final: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Inmobiliaria Madrid S.A."
                />
              </div>
              
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateObra(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Save className="w-4 h-4 inline mr-1" />
                  Crear Obra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentUpload() {
  const { user } = useAuth();
  const { isSuspended, suspensionReason, checkingSuspension } = useSuspensionStatus();
  const { modalConfig, showAlert, showConfirm, closeModal } = useModal();
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [selectedEmpresa, setSelectedEmpresa] = useState<string | null>(null);
  const [selectedObra, setSelectedObra] = useState<string | null>(null);
  const [selectedEmpresaObj, setSelectedEmpresaObj] = useState<Empresa | null>(null);
  const [selectedObraObj, setSelectedObraObj] = useState<Obra | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [fileId: string]: number }>({});
  const [uploadResults, setUploadResults] = useState<{ [fileId: string]: { success: boolean; message: string } }>({});
  const [selectedPlatform, setSelectedPlatform] = useState<string>('nalanda');
  const [selectedCategory, setSelectedCategory] = useState<string>('OTROS');
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [hasCaeCredentials, setHasCaeCredentials] = useState<boolean>(false);
  const [checkingCredentials, setCheckingCredentials] = useState<boolean>(true);
  const [showCredentialsModal, setShowCredentialsModal] = useState<boolean>(false);
  const [configuredPlatforms, setConfiguredPlatforms] = useState<string[]>([]); // Track which platforms have credentials
  const [existingDocuments, setExistingDocuments] = useState<any[]>([]); // Track existing documents for duplicate detection

  const platformOptions: PlatformOption[] = [
    {
      id: 'nalanda',
      name: 'Nalanda/Obralia',
      description: 'Plataforma principal de gestión CAE',
      color: 'bg-blue-600',
      icon: Globe
    },
    {
      id: 'ctaima',
      name: 'CTAIMA',
      description: 'Sistema de coordinación de actividades',
      color: 'bg-green-600',
      icon: Target
    },
    {
      id: 'ecoordina',
      name: 'Ecoordina',
      description: 'Plataforma de coordinación empresarial',
      color: 'bg-purple-600',
      icon: Building2
    }
  ];
  // All valid document categories from database enum
  const documentCategories = [
    { value: 'PRL', label: 'PRL - Prevención de Riesgos Laborales' },
    { value: 'APTITUD_MEDICA', label: 'Aptitud Médica' },
    { value: 'DNI-CIF', label: 'DNI / CIF' },
    { value: 'ALTA_SS', label: 'Alta Seguridad Social' },
    { value: 'CONTRATO', label: 'Contrato' },
    { value: 'SEGURO_RC', label: 'Seguro RC - Responsabilidad Civil' },
    { value: 'REA', label: 'REA - Registro Empresas Acreditadas' },
    { value: 'FORMACION_PRL', label: 'Formación PRL' },
    { value: 'EVAL_RIESGOS', label: 'Evaluación de Riesgos' },
    { value: 'CERT_MAQUINARIA', label: 'Certificación de Maquinaria' },
    { value: 'PLAN_SEGURIDAD', label: 'Plan de Seguridad y Salud' },
    { value: 'OTROS', label: 'Otros Documentos' }
  ];

  useEffect(() => {
    checkCaeCredentials();
  }, [user]);

  // Load existing documents for duplicate detection
  useEffect(() => {
    loadExistingDocuments();
  }, [user?.tenant_id, selectedObra]);

  const loadExistingDocuments = async () => {
    if (!user?.tenant_id || !selectedObra) return;

    try {
      console.log('🔍 [DocumentUpload] Loading existing documents for duplicate detection...');
      
      const { data: docs, error } = await supabaseServiceClient
        .from('documentos')
        .select('id, file, categoria, metadatos, hash_sha256, size_bytes')
        .eq('tenant_id', user.tenant_id)
        .eq('entidad_tipo', 'obra')
        .eq('entidad_id', selectedObra);

      if (error) {
        console.error('❌ [DocumentUpload] Error loading existing documents:', error);
        setExistingDocuments([]);
        return;
      }

      setExistingDocuments(docs || []);
      console.log(`✅ [DocumentUpload] Loaded ${docs?.length || 0} existing documents for duplicate check`);
    } catch (error) {
      console.error('❌ [DocumentUpload] Error loading documents:', error);
      setExistingDocuments([]);
    }
  };

  // Helper function to calculate file hash
  const calculateFileHash = async (file: File): Promise<string> => {
    try {
      const fileBuffer = await file.arrayBuffer();
      const hashArray = await crypto.subtle.digest('SHA-256', fileBuffer);
      return Array.from(new Uint8Array(hashArray))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    } catch (error) {
      console.error('Error calculating hash:', error);
      return `hash_${Date.now()}`;
    }
  };

  // Check if file is duplicate (against DB and currently selected files)
  const checkForDuplicates = async (files: File[]): Promise<{ duplicates: File[], unique: File[] }> => {
    const duplicates: File[] = [];
    const unique: File[] = [];

    console.log(`🔍 [DocumentUpload] Checking ${files.length} files for duplicates...`);
    console.log(`📊 [DocumentUpload] Existing documents in DB: ${existingDocuments.length}`);
    console.log(`📊 [DocumentUpload] Currently selected files: ${selectedFiles.length}`);

    for (const file of files) {
      let isDuplicate = false;

      // Check 1: Against existing documents in database
      const filenameDuplicateDB = existingDocuments.find(doc => 
        doc.metadatos?.original_filename === file.name
      );

      if (filenameDuplicateDB) {
        console.warn(`❌ [DocumentUpload] Duplicate in DB by filename: ${file.name}`);
        duplicates.push(file);
        isDuplicate = true;
        continue;
      }

      // Check 2: Against currently selected files
      const filenameDuplicateSelected = selectedFiles.find(selectedFile => 
        selectedFile.file.name === file.name
      );

      if (filenameDuplicateSelected) {
        console.warn(`❌ [DocumentUpload] Duplicate in selected files: ${file.name}`);
        duplicates.push(file);
        isDuplicate = true;
        continue;
      }

      // Check 3: By size and extension (more robust)
      const sizeDuplicateDB = existingDocuments.find(doc => {
        const docExtension = doc.metadatos?.original_filename?.split('.').pop()?.toLowerCase();
        const fileExtension = file.name.split('.').pop()?.toLowerCase();
        return doc.size_bytes === file.size && docExtension === fileExtension;
      });

      if (sizeDuplicateDB) {
        console.warn(`❌ [DocumentUpload] Duplicate in DB by size+extension: ${file.name} (${file.size} bytes)`);
        duplicates.push(file);
        isDuplicate = true;
        continue;
      }

      // Check 4: Against selected files by size
      const sizeDuplicateSelected = selectedFiles.find(selectedFile => {
        const selectedExtension = selectedFile.file.name.split('.').pop()?.toLowerCase();
        const fileExtension = file.name.split('.').pop()?.toLowerCase();
        return selectedFile.file.size === file.size && selectedExtension === fileExtension;
      });

      if (sizeDuplicateSelected) {
        console.warn(`❌ [DocumentUpload] Duplicate in selected by size: ${file.name}`);
        duplicates.push(file);
        isDuplicate = true;
        continue;
      }

      // If passed all checks, it's unique
      if (!isDuplicate) {
        console.log(`✅ [DocumentUpload] File is unique: ${file.name}`);
        unique.push(file);
      }
    }

    console.log(`📊 [DocumentUpload] Duplicate check complete: ${unique.length} unique, ${duplicates.length} duplicates`);
    return { duplicates, unique };
  };

  useEffect(() => {
    checkCaeCredentials();
  }, [user]);

  // Re-check credentials when modal closes or when navigating back to this page
  useEffect(() => {
    const handleFocus = () => {
      console.log('🔄 [DocumentUpload] Window focused - rechecking credentials');
      checkCaeCredentials();
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [user]);

  // Listen for credentials update events
  useEffect(() => {
    const handleCredentialsUpdated = () => {
      console.log('🔄 [DocumentUpload] Credentials updated - rechecking');
      checkCaeCredentials();
    };

    window.addEventListener('credentialsUpdated', handleCredentialsUpdated);
    return () => window.removeEventListener('credentialsUpdated', handleCredentialsUpdated);
  }, [user]);

  const checkCaeCredentials = async () => {
    try {
      setCheckingCredentials(true);
      const tenantId = user?.tenant_id || DEV_TENANT_ID;

      console.log('🔍 [DocumentUpload] Checking CAE credentials for tenant:', tenantId);

      const { data: credentials, error } = await supabaseServiceClient
        .from('credenciales_plataforma')
        .select('platform_type, username, password, is_active')
        .eq('tenant_id', tenantId);

      if (error) {
        console.error('❌ [DocumentUpload] Error checking CAE credentials:', error);
        setHasCaeCredentials(false);
        setConfiguredPlatforms([]);
        return;
      }

      console.log('📊 [DocumentUpload] Retrieved credentials:', credentials?.length || 0);

      // Check for ANY valid credential (Nalanda, CTAIMA, or Ecoordina)
      const validCredentials = (credentials || []).filter(c => {
        const isValid = c.is_active &&
          c.username && c.username.trim().length > 0 &&
          c.password && c.password.trim().length > 0 &&
          ['nalanda', 'ctaima', 'ecoordina'].includes(c.platform_type);

        if (isValid) {
          console.log('✅ [DocumentUpload] Valid credential found:', c.platform_type);
        }
        return isValid;
      });

      const hasCredentials = validCredentials.length > 0;
      setHasCaeCredentials(hasCredentials);

      // CRITICAL: Track which specific platforms have credentials
      const platformsWithCredentials = validCredentials.map(c => c.platform_type);
      setConfiguredPlatforms(platformsWithCredentials);

      // CRITICAL: Auto-select the first configured platform
      if (platformsWithCredentials.length > 0 && !platformsWithCredentials.includes(selectedPlatform)) {
        console.log('🔄 [DocumentUpload] Auto-selecting first configured platform:', platformsWithCredentials[0]);
        setSelectedPlatform(platformsWithCredentials[0]);
      }

      console.log(`${hasCredentials ? '✅' : '❌'} [DocumentUpload] CAE credentials check:`,
        hasCredentials ? `PASS (${validCredentials.length} platform(s): ${platformsWithCredentials.join(', ')})` : 'FAIL');
    } catch (error) {
      console.error('❌ [DocumentUpload] Error checking CAE credentials:', error);
      setHasCaeCredentials(false);
      setConfiguredPlatforms([]);
    } finally {
      setCheckingCredentials(false);
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    // Block file selection if account is suspended
    if (isSuspended) {
      showAlert(
        'No puede subir documentos mientras su cuenta esté suspendida. Contacte con la administración de ConstructIA.',
        'Cuenta Suspendida',
        'warning',
        '🚫'
      );
      event.target.value = '';
      return;
    }

    // CRITICAL: Block file selection if no CAE credentials configured
    if (!hasCaeCredentials) {
      showAlert(
        'Debe configurar al menos una credencial de plataforma CAE antes de seleccionar archivos.\n\nHaga clic en "Configurar Credenciales Ahora" para continuar.',
        'Configuración Obligatoria',
        'warning',
        '⚠️'
      );
      event.target.value = '';
      setShowCredentialsModal(true);
      return;
    }

    const files = Array.from(event.target.files || []);
    
    // CRITICAL: Check for duplicates
    const { duplicates, unique } = await checkForDuplicates(files);

    // Show alert if there are duplicates
    if (duplicates.length > 0 && unique.length === 0) {
      // All files are duplicates
      showAlert(
        `Todos los archivos seleccionados ya existen en esta obra.\n\nLos duplicados no se agregarán para prevenir errores en las plataformas CAE.\n\nArchivos duplicados:\n${duplicates.map(f => `• ${f.name}`).join('\n')}`,
        '🚫 Archivos Duplicados',
        'warning',
        '⚠️'
      );
    } else if (duplicates.length > 0 && unique.length > 0) {
      // Some duplicates, some unique
      showAlert(
        `Se detectaron ${duplicates.length} archivo(s) duplicado(s).\n\n✅ ${unique.length} archivo(s) nuevo(s) se agregarán.\n❌ ${duplicates.length} duplicado(s) se omitirán.\n\nArchivos duplicados:\n${duplicates.map(f => `• ${f.name}`).join('\n')}`,
        'Duplicados Detectados',
        'warning',
        '⚠️'
      );
    }

    // Add only unique files
    if (unique.length > 0) {
      const newFiles: SelectedFile[] = unique.map(file => ({
        file,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      }));

      setSelectedFiles(prev => [...prev, ...newFiles]);
      console.log(`✅ [DocumentUpload] Added ${unique.length} unique files`);
    }

    event.target.value = ''; // Reset input
  };

  const handleFolderSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    // Block folder selection if account is suspended
    if (isSuspended) {
      showAlert(
        'No puede subir documentos mientras su cuenta esté suspendida. Contacte con la administración de ConstructIA.',
        'Cuenta Suspendida',
        'warning',
        '🚫'
      );
      event.target.value = '';
      return;
    }

    // CRITICAL: Block folder selection if no CAE credentials configured
    if (!hasCaeCredentials) {
      showAlert(
        'Debe configurar al menos una credencial de plataforma CAE antes de seleccionar carpetas.\n\nHaga clic en "Configurar Credenciales Ahora" para continuar.',
        'Configuración Obligatoria',
        'warning',
        '⚠️'
      );
      event.target.value = '';
      setShowCredentialsModal(true);
      return;
    }

    const files = Array.from(event.target.files || []);
    
    if (files.length === 0) {
      showAlert(
        'La carpeta seleccionada está vacía o no contiene archivos válidos.',
        'Carpeta Vacía',
        'warning',
        '📁'
      );
      event.target.value = '';
      return;
    }

    // Filter only valid file types
    const validExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const validFiles = files.filter(file => {
      const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
      return validExtensions.includes(extension);
    });
    
    // Debug logs removed

    if (validFiles.length === 0) {
      showAlert(
        `La carpeta no contiene archivos con formatos válidos.\n\nFormatos soportados: ${validExtensions.join(', ')}`,
        'Sin Archivos Válidos',
        'warning',
        '📁'
      );
      event.target.value = '';
      return;
    }

    const skippedFiles = files.length - validFiles.length;
    
    // CRITICAL: Check for duplicates
    const { duplicates, unique } = await checkForDuplicates(validFiles);

    // Build message about folder upload
    let message = `📁 Carpeta procesada:\n\n`;
    message += `✅ ${validFiles.length} archivo(s) válido(s) encontrado(s)\n`;
    
    if (skippedFiles > 0) {
      message += `⚠️ ${skippedFiles} archivo(s) omitido(s) (formato no válido)\n`;
    }
    
    if (duplicates.length > 0) {
      message += `❌ ${duplicates.length} archivo(s) duplicado(s) (ya existen)\n`;
      message += `\nArchivos duplicados:\n${duplicates.map(f => `• ${f.name}`).join('\n')}`;
    }
    
    if (unique.length > 0) {
      message += `\n\n${unique.length} archivo(s) nuevo(s) se agregarán a la lista`;
    }

    // Show comprehensive alert
    if (duplicates.length > 0 || skippedFiles > 0) {
      await showAlert(
        message,
        'Carpeta Procesada',
        duplicates.length === validFiles.length ? 'warning' : 'info',
        '📁'
      );
    }

    // Add only unique files
    if (unique.length > 0) {
      const newFiles: SelectedFile[] = unique.map(file => ({
        file,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      }));

      setSelectedFiles(prev => [...prev, ...newFiles]);
      console.log(`✅ [DocumentUpload] Added ${unique.length} unique files from folder`);
      
      // Show success confirmation
      await showAlert(
        `✅ Se agregaron ${unique.length} archivo(s) a la lista de subida.\n\nAhora puede revisar los archivos y hacer clic en "Subir Documentos" cuando esté listo.`,
        'Archivos Agregados',
        'success',
        '✅'
      );
    }

    event.target.value = ''; // Reset input
  };

  // Helper function to recursively read ALL files from folders (handles batching)
  const readEntry = (entry: any, fileList: File[]): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (entry.isFile) {
        entry.file((file: File) => {
          fileList.push(file);
          resolve();
        }, (error: any) => {
          console.error('Error reading file:', error);
          resolve(); // Continue even if one file fails
        });
      } else if (entry.isDirectory) {
        const dirReader = entry.createReader();
        const readAllEntries = () => {
          dirReader.readEntries(async (entries: any[]) => {
            if (entries.length === 0) {
              // No more entries, done with this directory
              resolve();
              return;
            }
            
            // Process all entries in this batch
            for (const childEntry of entries) {
              await readEntry(childEntry, fileList);
            }
            
            // Call again to get next batch (directories can have many files)
            readAllEntries();
          }, (error: any) => {
            console.error('Error reading directory:', error);
            resolve(); // Continue even if directory read fails
          });
        };
        readAllEntries();
      } else {
        resolve();
      }
    });
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    // Block file drop if account is suspended
    if (isSuspended) {
      showAlert(
        'No puede subir documentos mientras su cuenta esté suspendida.',
        'Cuenta Suspendida',
        'warning',
        '🚫'
      );
      return;
    }

    // CRITICAL: Block file drop if no CAE credentials configured
    if (!hasCaeCredentials) {
      showAlert(
        'Debe configurar al menos una credencial de plataforma CAE antes de subir archivos.',
        'Configuración Obligatoria',
        'warning',
        '⚠️'
      );
      setShowCredentialsModal(true);
      return;
    }

    // Get all files including those inside folders
    const allFiles: File[] = [];
    const items = Array.from(event.dataTransfer.items);

    // Process each item (could be file or folder)
    for (const item of items) {
      if (item.kind === 'file') {
        const entry = item.webkitGetAsEntry();
        if (entry) {
          await readEntry(entry, allFiles);
        }
      }
    }

    if (allFiles.length === 0) {
      showAlert(
        'No se encontraron archivos válidos en los elementos arrastrados.',
        'Sin Archivos',
        'warning',
        '📁'
      );
      return;
    }

    // Filter only valid file types
    const validExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const validFiles = allFiles.filter(file => {
      const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
      return validExtensions.includes(extension);
    });

    // Debug logs removed

    if (validFiles.length === 0) {
      showAlert(
        `Los archivos arrastrados no tienen formatos válidos.\n\nFormatos soportados: ${validExtensions.join(', ')}`,
        'Sin Archivos Válidos',
        'warning',
        '📁'
      );
      return;
    }

    // CRITICAL: Check for duplicates
    const { duplicates, unique } = await checkForDuplicates(validFiles);

    const skippedFiles = allFiles.length - validFiles.length;

    // Build comprehensive message
    let message = `📦 Elementos procesados:\n\n`;
    message += `✅ ${validFiles.length} archivo(s) válido(s)\n`;
    
    if (skippedFiles > 0) {
      message += `⚠️ ${skippedFiles} archivo(s) omitido(s) (formato no válido)\n`;
    }
    
    if (duplicates.length > 0) {
      message += `❌ ${duplicates.length} duplicado(s) omitido(s)\n`;
      message += `\nArchivos duplicados:\n${duplicates.map(f => `• ${f.name}`).join('\n')}`;
    }
    
    if (unique.length > 0) {
      message += `\n\n${unique.length} archivo(s) nuevo(s) se agregarán`;
    }

    // Show alert if there are issues
    if (duplicates.length > 0 || skippedFiles > 0) {
      await showAlert(
        message,
        'Archivos Procesados',
        duplicates.length === validFiles.length ? 'warning' : 'info',
        '📦'
      );
    }

    // Add only unique files
    if (unique.length > 0) {
      const newFiles: SelectedFile[] = unique.map(file => ({
        file,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      }));

      setSelectedFiles(prev => [...prev, ...newFiles]);
      console.log(`✅ [DocumentUpload] Added ${unique.length} unique files via drag & drop`);
      
      // Show success confirmation
      await showAlert(
        `✅ Se agregaron ${unique.length} archivo(s) a la lista de subida.\n\nAhora puede revisar los archivos y hacer clic en "Subir Documentos" cuando esté listo.`,
        'Archivos Agregados',
        'success',
        '✅'
      );
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const removeFile = (fileId: string) => {
    setSelectedFiles(prev => prev.filter(f => f.id !== fileId));
    setUploadProgress(prev => {
      const newProgress = { ...prev };
      delete newProgress[fileId];
      return newProgress;
    });
    setUploadResults(prev => {
      const newResults = { ...prev };
      delete newResults[fileId];
      return newResults;
    });
  };

  const handleUpload = async () => {
    // CRITICAL: Block upload if account is suspended
    if (isSuspended) {
      showAlert(
        'No puede subir documentos mientras su cuenta esté suspendida.\n\nPor favor, contacte con la administración de ConstructIA para resolver esta situación.',
        'Cuenta Suspendida',
        'danger',
        '🚫'
      );
      return;
    }

    if (!selectedEmpresa || !selectedObra || selectedFiles.length === 0) {
      showAlert(
        'Por favor selecciona empresa, obra y al menos un archivo antes de continuar.',
        'Campos Requeridos',
        'warning',
        '📋'
      );
      return;
    }

    // CRITICAL: Re-check credentials before upload to ensure they're current
    await checkCaeCredentials();

    // MANDATORY VALIDATION: Cannot upload without CAE credentials
    if (!hasCaeCredentials) {
      showAlert(
        'No puede subir documentos sin configurar al menos una credencial de plataforma CAE.\n\nLos documentos serán enviados a plataformas CAE (Nalanda, CTAIMA o Ecoordina), por lo que es obligatorio configurar sus credenciales de acceso primero.\n\n✅ Haga clic en "Configurar Credenciales" para continuar.',
        'Configuración Obligatoria',
        'danger',
        '⚠️'
      );
      
      // FORCE open credentials modal - cannot proceed without this
      setShowCredentialsModal(true);
      return;
    }

    // CRITICAL: Validate that the selected platform has credentials configured
    if (!configuredPlatforms.includes(selectedPlatform)) {
      const platformName = platformOptions.find(p => p.id === selectedPlatform)?.name || selectedPlatform;
      const configuredNames = configuredPlatforms.map(p => platformOptions.find(opt => opt.id === p)?.name).join(', ');
      
      showAlert(
        `La plataforma seleccionada "${platformName}" no tiene credenciales configuradas.\n\nPlataformas configuradas: ${configuredNames}\n\nPor favor, seleccione una plataforma configurada o configure las credenciales para esta plataforma primero.`,
        'Plataforma No Configurada',
        'warning',
        '⚠️'
      );
      
      // Open credentials modal
      setShowCredentialsModal(true);
      return;
    }

    // CRITICAL: Validate storage limit before upload (if table exists)
    if (user?.id && user?.tenant_id) {
      try {
        const totalFilesSize = selectedFiles.reduce((sum, f) => sum + f.file.size, 0);
        
        console.log(`📦 [DocumentUpload] Checking storage limit for ${totalFilesSize} bytes...`);
        
        const storageCheck = await StorageTokensService.canUploadFile(
          user.id,
          user.tenant_id,
          totalFilesSize
        );

        if (!storageCheck.allowed) {
          const storageInfo = storageCheck.storageInfo;
          const needsGB = Math.ceil((totalFilesSize - storageInfo.available) / (1024 * 1024 * 1024));
          
          showConfirm(
            `Almacenamiento insuficiente para subir ${selectedFiles.length} archivo(s).\n\nTu plan tiene un límite de almacenamiento que está por alcanzarse.`,
            () => {
              // Navigate to subscription page to buy tokens
              window.location.href = '/client/subscription';
            },
            '⚠️ Límite de Almacenamiento Alcanzado',
            'warning',
            '📦',
            [
              `📊 Usado: ${formatBytes(storageInfo.used)} / ${formatBytes(storageInfo.limit)}`,
              `📁 Archivos a subir: ${formatBytes(totalFilesSize)}`,
              `❌ Espacio faltante: ${formatBytes(totalFilesSize - storageInfo.available)}`,
              `💡 Necesitas: ~${needsGB}GB adicionales`,
              `🛒 Puedes comprar tokens de almacenamiento en la sección Suscripción`
            ]
          );
          return;
        }
        
        console.log(`✅ [DocumentUpload] Storage check passed: ${storageCheck.storageInfo.available} bytes available`);
      } catch (storageError) {
        // Storage check failed - allow upload anyway (table might not exist yet)
        console.warn('⚠️ [DocumentUpload] Storage validation failed (table might not exist), allowing upload:', storageError);
      }
    }

    setUploading(true);
    const localResults: { [fileId: string]: { success: boolean; message: string } } = {};

    for (const selectedFile of selectedFiles) {
      try {
        // Validación crítica: verificar que el objeto file es realmente un File/Blob
        if (!(selectedFile.file instanceof File) && !(selectedFile.file instanceof Blob)) {
          console.error('❌ Invalid file object type:', {
            fileName: selectedFile.id,
            actualType: typeof selectedFile.file,
            constructor: selectedFile.file?.constructor?.name,
            isFile: selectedFile.file instanceof File,
            isBlob: selectedFile.file instanceof Blob
          });
          
          localResults[selectedFile.id] = {
            success: false,
            message: `Error: Objeto de archivo inválido (tipo: ${typeof selectedFile.file})`
          };
          continue; // Saltar este archivo y continuar con el siguiente
        }

        setUploadProgress(prev => ({ ...prev, [selectedFile.id]: 0 }));

        // Simulate upload progress
        for (let progress = 0; progress <= 100; progress += 20) {
          setUploadProgress(prev => ({ ...prev, [selectedFile.id]: progress }));
          await new Promise(resolve => setTimeout(resolve, 200));
        }

        // Upload to manual queue with real file storage
        console.log('📁 Starting real file upload to manual queue...');
        console.log('📁 File validation passed:', {
          fileName: selectedFile.file.name,
          fileSize: selectedFile.file.size,
          fileType: selectedFile.file.type,
          isFile: selectedFile.file instanceof File,
          isBlob: selectedFile.file instanceof Blob
        });
        
        // Use selected category from dropdown
        
        const document = await manualManagementService.addDocumentToQueue(
          user?.tenant_id || DEV_TENANT_ID, // Pass tenant_id as first parameter
          selectedEmpresa, // clientId
          selectedObra,    // projectId
          selectedFile.file,
          selectedCategory, // category - selected by user
          'normal',        // priority
          selectedPlatform, // platformTarget
          user?.id || DEV_ADMIN_USER_ID // userId
        );

        if (!document) {
          console.error('❌ [DocumentUpload] Failed to add document to queue');
          localResults[selectedFile.id] = {
            success: false,
            message: 'Error al subir archivo. Puede ser un documento duplicado o error de conexión.'
          };
          continue; // Continue with next file instead of throwing
        }
        
        localResults[selectedFile.id] = {
          success: true,
          message: 'Documento subido correctamente'
        };

        // Log audit event
        const tenantId = user?.tenant_id || DEV_TENANT_ID;
        try {
          await logAuditoria(
            tenantId,
            user?.id || DEV_ADMIN_USER_ID,
            'document.uploaded_to_queue',
            'documento',
            document.document_id,
            {
              categoria: selectedCategory,
              obra_id: selectedObra,
              filename: selectedFile.file.name,
              real_file_uploaded: true,
              queue_id: document.id
            },
            '127.0.0.1', // IP address - in production get from request
            navigator.userAgent,
            'success'
          );
        } catch (auditError) {
          console.warn('⚠️ [DocumentUpload] Audit logging failed (non-critical):', auditError);
          // Don't fail the upload for audit errors
        }

      } catch (error) {
        console.error('Error uploading file:', error);
        localResults[selectedFile.id] = {
          success: false,
          message: error instanceof Error ? 
            `Error: ${error.message}` : 
            'Error desconocido al subir archivo'
        };
      }
    }

    // Update state once with all results
    setUploadResults(prev => ({ ...prev, ...localResults }));
    
    setUploading(false);
    
    // Show success message and redirect
    const allResults = Object.values(localResults);
    const successCount = allResults.filter(r => r.success).length;
    const errorCount = allResults.filter(r => !r.success).length;
    
    if (successCount > 0) {
      // Show success message without alert to avoid disrupting UX
      console.log(`✅ [DocumentUpload] Upload completed: ${successCount} success, ${errorCount} errors`);
      
      // Clear successful files only
      setSelectedFiles(prev => prev.filter(file => {
        const result = localResults[file.id];
        return result && !result.success; // Keep only failed files
      }));
      
      // Show success notification
      const message = `${successCount} documento(s) subido(s) correctamente${errorCount > 0 ? ` • ${errorCount} error(es)` : ''}`;
      
      // Use a non-blocking notification instead of alert
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-green-600 text-white p-4 rounded-lg shadow-lg z-50 max-w-md';
      notification.innerHTML = `
        <div class="flex items-center">
          <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
          </svg>
          <div>
            <div class="font-semibold">✅ ${successCount} documento(s) subido(s)</div>
            <div class="text-sm">Actualizando lista automáticamente...</div>
          </div>
        </div>
      `;
      document.body.appendChild(notification);
      
      // Remove notification after 5 seconds
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 5000);
      
      // Trigger automatic refresh of documents list
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('documentsUploaded'));
      }, 1000);
      
    } else {
      console.error('❌ [DocumentUpload] All uploads failed');
      // Show error notification instead of alert
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50 max-w-md';
      notification.innerHTML = `
        <div class="flex items-center">
          <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
          </svg>
          <div>
            <div class="font-semibold">Error al subir documentos</div>
            <div class="text-sm">Revisa los mensajes de error</div>
          </div>
        </div>
      `;
      document.body.appendChild(notification);
      
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 5000);
    }
    
    // Reset progress for all files
    setUploadProgress({});
    // Keep upload results visible so user can see what failed
  };

  const canUpload = selectedEmpresa && selectedObra && selectedFiles.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Subir Documentos</h1>
        <p className="text-gray-600">Sube tus documentos siguiendo la estructura jerárquica</p>
        <div className="mt-2 bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium inline-block">
          ✅ SELECCIONA ARCHIVOS SIGUIENDO LA JERARQUIA
        </div>
      </div>

      {/* Suspension Blocker */}
      {isSuspended && (
        <SuspensionBlocker
          message="No puedes subir documentos mientras tu cuenta esté suspendida. Por favor, contacta con la administración de ConstructIA o actualiza tu suscripción para reactivar esta funcionalidad."
        />
      )}

      {/* CAE Credentials Warning */}
      {checkingCredentials ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center">
            <Loader2 className="w-5 h-5 text-gray-500 animate-spin mr-3" />
            <span className="text-gray-700">Verificando configuración de credenciales CAE...</span>
          </div>
        </div>
      ) : !hasCaeCredentials ? (
        <div className="bg-red-50 border-2 border-red-500 rounded-xl p-6 shadow-lg">
          <div className="flex items-start">
            <div className="flex-shrink-0 w-12 h-12 bg-red-600 rounded-full flex items-center justify-center mr-4">
              <AlertCircle className="w-7 h-7 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-red-900 mb-2 text-lg">
                🚫 CONFIGURACIÓN OBLIGATORIA: Credenciales CAE Requeridas
              </h3>
              <p className="text-red-800 mb-3 leading-relaxed">
                <strong>No puede subir documentos sin configurar credenciales de plataforma CAE.</strong>
              </p>
              <p className="text-red-700 text-sm mb-4 leading-relaxed">
                Los documentos serán enviados a plataformas externas (Nalanda/Obralia, CTAIMA o Ecoordina), 
                por lo que es <strong>obligatorio</strong> configurar al menos una credencial de acceso antes de continuar.
              </p>
              <div className="bg-red-100 border border-red-300 rounded-lg p-3 mb-4">
                <p className="text-red-900 text-sm font-semibold">
                  📋 Requisito: Al menos 1 plataforma configurada (Nalanda, CTAIMA o Ecoordina)
                </p>
              </div>
              <button
                onClick={() => setShowCredentialsModal(true)}
                className="inline-flex items-center px-6 py-3 bg-red-600 hover:bg-red-700 text-white text-base font-bold rounded-lg transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
              >
                <Key className="w-5 h-5 mr-2" />
                Configurar Credenciales Ahora (Obligatorio)
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-green-50 border-2 border-green-500 rounded-lg p-4 shadow-sm">
          <div className="flex items-center">
            <div className="flex-shrink-0 w-10 h-10 bg-green-600 rounded-full flex items-center justify-center mr-3">
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-green-900 text-base font-bold">
                ✅ Credenciales CAE configuradas correctamente
              </span>
              <p className="text-green-700 text-sm mt-1">
                Puede proceder a subir documentos
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hierarchical Selection */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <HierarchicalSelector
          onSelectionChange={(empresaId, obraId, empresa, obra) => {
            setSelectedEmpresa(empresaId);
            setSelectedObra(obraId);
            setSelectedEmpresaObj(empresa || null);
            setSelectedObraObj(obra || null);
          }}
          selectedEmpresa={selectedEmpresa}
          selectedObra={selectedObra}
        />
      </div>

      {/* Upload Instructions Info */}
      {selectedEmpresa && selectedObra && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg shadow-sm border-2 border-blue-200 p-6">
          <div className="flex items-start mb-4">
            <AlertCircle className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-bold text-blue-900 mb-2">📁 Instrucciones para Subir Documentos</h3>
              <div className="space-y-3 text-blue-800">
                <div className="flex items-start">
                  <span className="font-semibold mr-2">•</span>
                  <p>
                    <span className="font-semibold">Organización por Proyecto:</span> Suba todos los documentos relacionados con este proyecto en una misma sesión
                  </p>
                </div>
                <div className="flex items-start">
                  <span className="font-semibold mr-2">•</span>
                  <p>
                    <span className="font-semibold">Sin límite de documentos:</span> Puede subir todos los documentos que necesite según su plan de suscripción
                  </p>
                </div>
                <div className="flex items-start">
                  <span className="font-semibold mr-2">•</span>
                  <p>
                    <span className="font-semibold">Control de espacio:</span> El sistema verifica automáticamente su espacio disponible y plan contratado
                  </p>
                </div>
                <div className="flex items-start">
                  <span className="font-semibold mr-2">•</span>
                  <p>
                    <span className="font-semibold">Categoría seleccionada:</span> Los documentos se clasifican según tu selección (por defecto "OTROS")
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 mt-4">
            <div className="flex items-start">
              <FolderOpen className="w-5 h-5 text-amber-600 mr-2 flex-shrink-0" />
              <div>
                <p className="text-amber-900 font-semibold mb-1">📁 Cómo Subir Carpetas Completas</p>
                <p className="text-amber-800 text-sm mb-2">
                  Puede seleccionar carpetas completas con múltiples archivos. El sistema procesará automáticamente todos los archivos válidos dentro de la carpeta.
                </p>
                <div className="text-amber-700 text-xs space-y-1 ml-4 mb-2">
                  <div><span className="font-bold">Método 1 - Botón "Seleccionar Carpeta":</span></div>
                  <div>  1️⃣ Click en "Seleccionar Carpeta" (botón azul)</div>
                  <div>  2️⃣ Navegue hasta la carpeta PADRE (ej: Descargas)</div>
                  <div>  3️⃣ Click UNA VEZ en la carpeta que desea subir</div>
                  <div>  4️⃣ Click en "Subir" o "Seleccionar Carpeta" (NO entre en la carpeta)</div>
                  <div className="mt-1"><span className="font-bold">Método 2 - Arrastrar y Soltar (Recomendado):</span></div>
                  <div>  • Arrastre la carpeta completa desde su explorador de archivos</div>
                  <div>  • Suéltela en el área de "Arrastra archivos o carpetas aquí"</div>
                </div>
                <div className="text-amber-700 text-xs space-y-1 ml-4 mt-2">
                  <div>• ✅ Solo se subirán archivos con formatos válidos (PDF, JPG, PNG)</div>
                  <div>• ❌ Archivos duplicados se omitirán automáticamente</div>
                  <div>• 📊 Recibirá un resumen completo del procesamiento</div>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowInfoModal(true)}
            className="mt-4 w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium flex items-center justify-center transition-colors"
          >
            <FileText className="w-4 h-4 mr-2" />
            Ver Todas las Categorías Disponibles
          </button>
        </div>
      )}

      {/* Document Category Selection */}
      {selectedEmpresa && selectedObra && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">📁 Categoría del Documento</h3>
          <p className="text-sm text-gray-600 mb-4">
            Selecciona la categoría que mejor describe los documentos que vas a subir
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {documentCategories.map((category) => (
              <button
                key={category.value}
                type="button"
                onClick={() => setSelectedCategory(category.value)}
                className={`flex items-center p-3 border-2 rounded-lg transition-all text-left ${
                  selectedCategory === category.value
                    ? 'border-blue-500 bg-blue-50 shadow-md'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex-1">
                  <div className="flex items-center">
                    {selectedCategory === category.value && (
                      <CheckCircle className="w-4 h-4 text-blue-600 mr-2" />
                    )}
                    <span className={`text-sm font-semibold ${
                      selectedCategory === category.value ? 'text-blue-900' : 'text-gray-700'
                    }`}>
                      {category.label}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Platform Selection - ONLY SHOW CONFIGURED PLATFORMS */}
      {selectedEmpresa && selectedObra && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Plataforma de Destino</h3>
          <p className="text-sm text-gray-600 mb-4">
            ⚠️ Solo se muestran las plataformas para las que tiene credenciales configuradas
          </p>
          
          {configuredPlatforms.length === 0 ? (
            <div className="bg-red-50 border-2 border-red-500 rounded-lg p-6 text-center">
              <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-3" />
              <p className="text-red-900 font-bold mb-2">
                No hay plataformas configuradas
              </p>
              <p className="text-red-700 text-sm mb-4">
                Configure al menos una credencial de plataforma para continuar
              </p>
              <button
                onClick={() => setShowCredentialsModal(true)}
                className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold"
              >
                Configurar Credenciales
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {platformOptions.map((platform) => {
                const Icon = platform.icon;
                const isSelected = selectedPlatform === platform.id;
                const isConfigured = configuredPlatforms.includes(platform.id);
                
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={async () => {
                      if (isConfigured) {
                        setSelectedPlatform(platform.id);
                      } else {
                        await showAlert(
                          `⚠️ Plataforma ${platform.name} no configurada\n\n` +
                          `No tiene credenciales configuradas para ${platform.name}.\n\n` +
                          `Por favor, configure las credenciales primero antes de seleccionar esta plataforma.`,
                          'warning'
                        );
                        setShowCredentialsModal(true);
                      }
                    }}
                    disabled={!isConfigured}
                    className={`flex items-center p-4 border-2 rounded-lg transition-all relative ${
                      !isConfigured
                        ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                        : isSelected 
                        ? 'border-green-500 bg-green-50 shadow-lg' 
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 cursor-pointer'
                    }`}
                  >
                    {!isConfigured && (
                      <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                        🔒 No configurada
                      </div>
                    )}
                    {isConfigured && isSelected && (
                      <div className="absolute top-2 right-2 bg-green-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                        ✓ Seleccionada
                      </div>
                    )}
                    <div className={`w-10 h-10 ${platform.color} rounded-lg flex items-center justify-center mr-3 ${!isConfigured ? 'opacity-40' : ''}`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-left flex-1">
                      <h4 className={`font-semibold ${!isConfigured ? 'text-gray-400' : 'text-gray-900'}`}>
                        {platform.name}
                      </h4>
                      <p className={`text-sm ${!isConfigured ? 'text-gray-400' : 'text-gray-600'}`}>
                        {platform.description}
                      </p>
                      {isConfigured && (
                        <div className="flex items-center mt-1">
                          <CheckCircle className="w-3 h-3 text-green-600 mr-1" />
                          <span className="text-xs text-green-600 font-semibold">Credenciales OK</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          
          {/* Quick Access to Configure More Platforms */}
          {configuredPlatforms.length > 0 && configuredPlatforms.length < 3 && (
            <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Key className="w-5 h-5 text-blue-600 mr-2" />
                  <span className="text-sm text-blue-800">
                    ¿Necesita configurar otra plataforma? ({3 - configuredPlatforms.length} disponibles)
                  </span>
                </div>
                <button
                  onClick={() => setShowCredentialsModal(true)}
                  className="text-blue-600 hover:text-blue-700 text-sm font-semibold underline"
                >
                  Configurar más plataformas
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {/* File Upload Area */}
      {selectedEmpresa && selectedObra && selectedPlatform && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Archivos</h3>
          
          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-green-400 transition-colors"
          >
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-gray-900 mb-2">
              Arrastra archivos o carpetas aquí (🎯 Recomendado para carpetas)
            </h4>
            <p className="text-gray-600 mb-4">
              Formatos soportados: PDF, JPG, JPEG, PNG (máx. 20MB por archivo)
            </p>
            
            {/* File Upload Input */}
            <input
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
              disabled={isSuspended || !hasCaeCredentials}
            />
            
            {/* Folder Upload Input */}
            <input
              type="file"
              // @ts-ignore - webkitdirectory is not in TypeScript types but works in modern browsers
              webkitdirectory="true"
              directory="true"
              multiple
              onChange={handleFolderSelect}
              className="hidden"
              id="folder-upload"
              disabled={isSuspended || !hasCaeCredentials}
            />
            
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <label
                htmlFor={isSuspended || !hasCaeCredentials ? undefined : "file-upload"}
                className={`px-6 py-2 rounded-lg transition-colors inline-flex items-center gap-2 ${
                  isSuspended || !hasCaeCredentials
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700 text-white cursor-pointer'
                }`}
                title={
                  isSuspended 
                    ? 'Cuenta suspendida - No disponible' 
                    : !hasCaeCredentials
                    ? 'Configure credenciales CAE primero'
                    : 'Seleccionar archivos individuales'
                }
              >
                <FileText className="w-4 h-4" />
                Seleccionar Archivos
              </label>
              
              <label
                htmlFor={isSuspended || !hasCaeCredentials ? undefined : "folder-upload"}
                className={`px-6 py-2 rounded-lg transition-colors inline-flex items-center gap-2 ${
                  isSuspended || !hasCaeCredentials
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                }`}
                title={
                  isSuspended 
                    ? 'Cuenta suspendida - No disponible' 
                    : !hasCaeCredentials
                    ? 'Configure credenciales CAE primero'
                    : 'Seleccionar carpeta completa con todos sus archivos'
                }
              >
                <FolderOpen className="w-4 h-4" />
                Seleccionar Carpeta
              </label>
            </div>
          </div>

          {/* Selected Files */}
          {selectedFiles.length > 0 && (
            <div className="mt-6">
              <h4 className="font-medium text-gray-900 mb-3">
                Archivos Seleccionados ({selectedFiles.length})
              </h4>
              <div className="space-y-3">
                {selectedFiles.map((selectedFile) => (
                  <div key={selectedFile.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <FileText className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="font-medium text-gray-900">{selectedFile.file.name}</p>
                        <p className="text-sm text-gray-600">
                          {(selectedFile.file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {uploadProgress[selectedFile.id] !== undefined && (
                        <div className="w-24">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-green-600 h-2 rounded-full transition-all duration-300"
                              style={{ width: `${uploadProgress[selectedFile.id]}%` }}
                            ></div>
                          </div>
                          <span className="text-xs text-gray-600">{uploadProgress[selectedFile.id]}%</span>
                        </div>
                      )}
                      
                      {uploadResults[selectedFile.id] && (
                        <div className="flex items-center">
                          {uploadResults[selectedFile.id].success ? (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-red-600" />
                          )}
                        </div>
                      )}
                      
                      <button
                        onClick={() => removeFile(selectedFile.id)}
                        disabled={uploading}
                        className="text-red-600 hover:text-red-700 disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload Button */}
          {selectedFiles.length > 0 && (
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleUpload}
                disabled={
                  isSuspended ||
                  !hasCaeCredentials ||
                  !selectedEmpresa ||
                  !selectedObra ||
                  !selectedPlatform ||
                  selectedFiles.length === 0 ||
                  uploading
                }
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center"
                title={
                  isSuspended 
                    ? 'Cuenta suspendida - No puede subir documentos' 
                    : !hasCaeCredentials
                    ? 'Configure credenciales CAE primero'
                    : ''
                }
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Subiendo...
                  </>
                ) : isSuspended ? (
                  <>
                    <AlertCircle className="w-5 h-5 mr-2" />
                    Cuenta Suspendida
                  </>
                ) : !hasCaeCredentials ? (
                  <>
                    <Lock className="w-5 h-5 mr-2" />
                    Bloqueado - Configure Credenciales
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5 mr-2" />
                    Subir {selectedFiles.length} Archivo{selectedFiles.length > 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selection Summary */}
      {(selectedEmpresa || selectedObra) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-medium text-blue-800 mb-2">Destino Seleccionado</h4>
          <div className="text-sm text-blue-700">
            {selectedEmpresa && (
              <p>📍 Empresa: {selectedEmpresaObj?.razon_social}</p>
            )}
            {selectedObra && (
              <p>📁 Obra: {selectedObraObj?.nombre_obra}</p>
            )}
            <p>📄 Categoría: {documentCategories.find(c => c.value === selectedCategory)?.label || selectedCategory}</p>
            {selectedPlatform && (
              <p>🌐 Plataforma: {platformOptions.find(p => p.id === selectedPlatform)?.name}</p>
            )}
          </div>
        </div>
      )}

      {/* Platform Credentials Configuration Modal - MANDATORY */}
      {showCredentialsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border-4 border-red-500">
            {/* MANDATORY Header */}
            <div className="sticky top-0 bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-5 flex items-center justify-between">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center mr-4">
                  <Key className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">⚠️ Configuración Obligatoria de Credenciales</h2>
                  <p className="text-sm text-red-100 mt-1">
                    Debe configurar al menos una plataforma para poder subir documentos
                  </p>
                </div>
              </div>
              <button
                onClick={async () => {
                  if (!hasCaeCredentials) {
                    const confirmed = await showConfirm(
                      '⚠️ Aún no ha configurado ninguna credencial.\n\nSin credenciales CAE no podrá subir documentos.\n\n¿Está seguro que desea cerrar?',
                      'warning',
                      'Cerrar de todos modos',
                      '⚠️'
                    );
                    if (!confirmed) {
                      return;
                    }
                  }
                  setShowCredentialsModal(false);
                  checkCaeCredentials();
                }}
                className="text-white hover:bg-white hover:bg-opacity-20 transition-colors p-2 rounded-lg"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            {/* Mandatory Notice */}
            <div className="bg-amber-50 border-b-2 border-amber-400 px-6 py-4">
              <div className="flex items-start">
                <AlertCircle className="w-6 h-6 text-amber-600 mr-3 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-900 font-semibold mb-1">
                    📋 Requisito Obligatorio de la Plataforma
                  </p>
                  <p className="text-amber-800 text-sm leading-relaxed">
                    Los documentos que suba serán procesados y enviados automáticamente a plataformas CAE externas 
                    (Nalanda/Obralia, CTAIMA o Ecoordina). Por coherencia del sistema, <strong>debe tener configuradas 
                    credenciales de acceso</strong> a al menos una de estas plataformas antes de subir documentos.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <PlatformCredentialsManager
                onCredentialsSaved={() => {
                  console.log('✅ [DocumentUpload] Credentials saved, rechecking...');
                  checkCaeCredentials();
                  setShowCredentialsModal(false);
                }}
              />
            </div>
            
            {/* Footer with action button */}
            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  {hasCaeCredentials ? (
                    <span className="flex items-center text-green-700 font-semibold">
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Credenciales configuradas - Puede cerrar y continuar
                    </span>
                  ) : (
                    <span className="flex items-center text-red-700 font-semibold">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Configure al menos una plataforma para continuar
                    </span>
                  )}
                </div>
                <button
                  onClick={async () => {
                    if (!hasCaeCredentials) {
                      await showAlert('⚠️ Debe configurar al menos una credencial antes de cerrar', 'warning');
                      return;
                    }
                    setShowCredentialsModal(false);
                    checkCaeCredentials();
                  }}
                  disabled={!hasCaeCredentials}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                >
                  {hasCaeCredentials ? 'Continuar' : 'Configure Credenciales Primero'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category Info Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Categorías de Documentos Disponibles</h3>
              <button
                onClick={() => setShowInfoModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="mb-4">
              <p className="text-gray-700 mb-4">
                Las siguientes categorías están disponibles para clasificar documentos:
              </p>
              
              <div className="grid grid-cols-1 gap-2 text-sm">
                {documentCategories.map(category => (
                  <div key={category.value} className="bg-gray-50 px-3 py-2 rounded border hover:bg-gray-100 transition-colors">
                    <span className="font-medium text-gray-900">{category.label}</span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <div className="flex items-start">
                <AlertCircle className="w-5 h-5 text-blue-600 mr-2 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-blue-900 font-medium mb-1">Selección de Categoría</p>
                  <p className="text-blue-800 text-sm">
                    Selecciona la categoría apropiada antes de subir tus documentos. 
                    La categoría por defecto es "Otros Documentos" pero puedes cambiarla según necesites.
                    Puede reclasificarlos posteriormente desde la sección de gestión de documentos si es necesario.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex justify-end">
              <button
                onClick={() => setShowInfoModal(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Entendido
              </button>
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