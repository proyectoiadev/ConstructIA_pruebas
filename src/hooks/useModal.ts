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
    type: 'warning' | 'danger' | 'info' | 'success' = 'warning',
    title: string = 'Confirmar Acción',
    emoji?: string,
    details?: string[]
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      setModalConfig({
        isOpen: true,
        title,
        message,
        type,
        emoji,
        details,
        confirmText: 'Confirmar',
        cancelText: 'Cancelar',
        onConfirm: () => {
          setModalConfig(prev => ({ ...prev, isOpen: false }));
          resolve(true);
        },
        onCancel: () => {
          setModalConfig(prev => ({ ...prev, isOpen: false }));
          resolve(false);
        }
      });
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
