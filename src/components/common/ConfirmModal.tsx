import React from 'react';
import { AlertTriangle, CheckCircle, Info, XCircle, X, AlertCircle } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onCancel?: () => void;
  title: string;
  message: string;
  type?: 'warning' | 'danger' | 'info' | 'success';
  confirmText?: string;
  cancelText?: string;
  emoji?: string;
  details?: string[];
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  onCancel,
  title,
  message,
  type = 'warning',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  emoji,
  details
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'danger':
        return <AlertTriangle className="w-16 h-16 text-red-600" />;
      case 'warning':
        return <AlertCircle className="w-16 h-16 text-amber-600" />;
      case 'success':
        return <CheckCircle className="w-16 h-16 text-green-600" />;
      case 'info':
        return <Info className="w-16 h-16 text-blue-600" />;
      default:
        return <AlertTriangle className="w-16 h-16 text-amber-600" />;
    }
  };

  const getColors = () => {
    switch (type) {
      case 'danger':
        return {
          bg: 'bg-red-50',
          border: 'border-red-500',
          iconBg: 'bg-red-100',
          button: 'bg-red-600 hover:bg-red-700',
          title: 'text-red-900'
        };
      case 'warning':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-500',
          iconBg: 'bg-amber-100',
          button: 'bg-amber-600 hover:bg-amber-700',
          title: 'text-amber-900'
        };
      case 'success':
        return {
          bg: 'bg-green-50',
          border: 'border-green-500',
          iconBg: 'bg-green-100',
          button: 'bg-green-600 hover:bg-green-700',
          title: 'text-green-900'
        };
      case 'info':
        return {
          bg: 'bg-blue-50',
          border: 'border-blue-500',
          iconBg: 'bg-blue-100',
          button: 'bg-blue-600 hover:bg-blue-700',
          title: 'text-blue-900'
        };
    }
  };

  const colors = getColors();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all">
        {/* Header */}
        <div className={`${colors.bg} border-b-4 ${colors.border} px-6 py-5 rounded-t-2xl`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`${colors.iconBg} p-3 rounded-full`}>
                {emoji ? (
                  <span className="text-4xl">{emoji}</span>
                ) : (
                  getIcon()
                )}
              </div>
              <h3 className={`text-xl font-bold ${colors.title}`}>
                {title}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          <p className="text-gray-700 text-base leading-relaxed mb-4">
            {message}
          </p>

          {/* Details list */}
          {details && details.length > 0 && (
            <div className={`${colors.bg} border ${colors.border} rounded-lg p-4 mb-4`}>
              <ul className="space-y-2">
                {details.map((detail, index) => (
                  <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-base">•</span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-6 py-4 bg-gray-50 rounded-b-2xl flex gap-3 justify-end">
          {cancelText && (
            <button
              onClick={() => {
                if (onCancel) {
                  onCancel();
                } else {
                  onClose();
                }
              }}
              className="px-6 py-2.5 bg-white border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`px-6 py-2.5 ${colors.button} text-white rounded-lg font-semibold transition-colors shadow-lg`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
