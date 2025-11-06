/**
 * Unified document status utilities
 * Ensures consistent status handling across admin and client panels
 */

// Valid statuses from database enum 'queue_status'
export type DocumentStatus = 'queued' | 'in_progress' | 'uploaded' | 'error' | 'validated' | 'corrupted';

// Status display configuration
interface StatusConfig {
  label: string;
  color: string;
  icon: string;
  description: string;
}

const STATUS_CONFIG: Record<DocumentStatus, StatusConfig> = {
  queued: {
    label: 'En Cola',
    color: 'bg-gray-100 text-gray-800 border-gray-200',
    icon: '⏱️',
    description: 'Documento en espera de procesamiento'
  },
  in_progress: {
    label: 'Procesando',
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    icon: '🔄',
    description: 'Documento siendo procesado'
  },
  uploaded: {
    label: 'Subido',
    color: 'bg-green-100 text-green-800 border-green-200',
    icon: '✅',
    description: 'Documento subido exitosamente'
  },
  validated: {
    label: 'Validado',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: '🎯',
    description: 'Documento validado por administrador'
  },
  error: {
    label: 'Error',
    color: 'bg-red-100 text-red-800 border-red-200',
    icon: '❌',
    description: 'Error al procesar documento'
  },
  corrupted: {
    label: 'Corrupto',
    color: 'bg-orange-100 text-orange-800 border-orange-200',
    icon: '⚠️',
    description: 'Archivo corrupto o inválido'
  }
};

/**
 * Get status color classes
 */
export function getStatusColor(status: string): string {
  const normalizedStatus = normalizeStatus(status);
  return STATUS_CONFIG[normalizedStatus]?.color || 'bg-gray-100 text-gray-800 border-gray-200';
}

/**
 * Get status text with emoji
 */
export function getStatusText(status: string): string {
  const normalizedStatus = normalizeStatus(status);
  const config = STATUS_CONFIG[normalizedStatus];
  return config ? `${config.icon} ${config.label}` : status;
}

/**
 * Get status label without emoji
 */
export function getStatusLabel(status: string): string {
  const normalizedStatus = normalizeStatus(status);
  return STATUS_CONFIG[normalizedStatus]?.label || status;
}

/**
 * Get status icon
 */
export function getStatusIcon(status: string): string {
  const normalizedStatus = normalizeStatus(status);
  return STATUS_CONFIG[normalizedStatus]?.icon || '📄';
}

/**
 * Get status description
 */
export function getStatusDescription(status: string): string {
  const normalizedStatus = normalizeStatus(status);
  return STATUS_CONFIG[normalizedStatus]?.description || 'Estado desconocido';
}

/**
 * Normalize legacy status values to current enum values
 */
function normalizeStatus(status: string): DocumentStatus {
  const statusLower = status?.toLowerCase() || '';
  
  // Map legacy statuses to current ones
  const statusMap: Record<string, DocumentStatus> = {
    // Current valid statuses
    'queued': 'queued',
    'in_progress': 'in_progress',
    'uploaded': 'uploaded',
    'error': 'error',
    'validated': 'validated',
    'corrupted': 'corrupted',
    
    // Legacy mappings
    'pending': 'queued',
    'processing': 'in_progress',
    'uploading': 'in_progress',
    'completed': 'uploaded',
    'subido': 'uploaded',
    'en_cola': 'queued',
    'procesando': 'in_progress'
  };
  
  return statusMap[statusLower] || 'queued';
}

/**
 * Get all valid statuses for filters
 */
export function getAllStatuses(): Array<{ value: DocumentStatus; label: string; icon: string }> {
  return Object.entries(STATUS_CONFIG).map(([value, config]) => ({
    value: value as DocumentStatus,
    label: config.label,
    icon: config.icon
  }));
}

/**
 * Check if status is final (no more processing needed)
 */
export function isFinalStatus(status: string): boolean {
  const normalizedStatus = normalizeStatus(status);
  return ['uploaded', 'validated', 'error', 'corrupted'].includes(normalizedStatus);
}

/**
 * Check if status indicates success
 */
export function isSuccessStatus(status: string): boolean {
  const normalizedStatus = normalizeStatus(status);
  return ['uploaded', 'validated'].includes(normalizedStatus);
}

/**
 * Check if status indicates failure
 */
export function isErrorStatus(status: string): boolean {
  const normalizedStatus = normalizeStatus(status);
  return ['error', 'corrupted'].includes(normalizedStatus);
}

/**
 * Check if status indicates processing
 */
export function isProcessingStatus(status: string): boolean {
  const normalizedStatus = normalizeStatus(status);
  return ['queued', 'in_progress'].includes(normalizedStatus);
}
