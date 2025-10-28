// Custom hook to replace browser's alert() and confirm() with professional modals
import { useState, useCallback } from 'react';

export interface ModalConfig {
  isOpen: boolean;
  title: string;
  message: string;
  type: 'warning' | 'danger' | 'info' | 'success';
  emoji?: string;
  details?: string[];
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

export function useModal() {
  const [modalConfig, setModalConfig] = useState<ModalConfig>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    confirmText: 'Aceptar',
    cancelText: 'Cancelar',
    onConfirm: () => {}
  });

  const showAlert = useCallback((message: string, title: string = 'Aviso', type: 'warning' | 'danger' | 'info' | 'success' = 'info', emoji?: string) => {
    setModalConfig({
      isOpen: true,
      title,
      message,
      type,
      emoji,
      confirmText: 'Entendido',
      cancelText: '',
      onConfirm: () => {}
    });
  }, []);

  const showConfirm = useCallback((
    message: string,
    onConfirm: () => void,
    title: string = 'Confirmar Acción',
    type: 'warning' | 'danger' | 'info' | 'success' = 'warning',
    emoji?: string,
    details?: string[]
  ) => {
    setModalConfig({
      isOpen: true,
      title,
      message,
      type,
      emoji,
      details,
      confirmText: 'Confirmar',
      cancelText: 'Cancelar',
      onConfirm
    });
  }, []);

  const closeModal = useCallback(() => {
    setModalConfig(prev => ({ ...prev, isOpen: false }));
  }, []);

  return {
    modalConfig,
    showAlert,
    showConfirm,
    closeModal,
    setModalConfig
  };
}
