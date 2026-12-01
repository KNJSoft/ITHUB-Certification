import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  variant?: 'danger' | 'violet';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  loading = false,
  variant = 'danger',
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="bg-[#0a0f1d] border border-[#7c3aed30] w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'p-2.5 rounded-xl border',
                variant === 'danger'
                  ? 'bg-red-500/10 border-red-500/20 text-red-400'
                  : 'bg-[#7c3aed]/10 border-[#7c3aed]/20 text-[#a78bfa]'
              )}
            >
              <AlertTriangle size={20} />
            </div>
            <h2 id="confirm-modal-title" className="text-lg font-black text-white uppercase tracking-tight">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Fermer la fenêtre de confirmation"
            className="w-8 h-8 rounded-full bg-[#7c3aed10] text-[#94a3b8] hover:text-white hover:bg-[#7c3aed] flex items-center justify-center transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-sm text-[#94a3b8] leading-relaxed">{message}</p>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 bg-[#0f172a] border border-[#7c3aed20] text-[#cbd5e1] rounded-xl font-bold text-xs uppercase tracking-widest hover:border-[#7c3aed] transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'flex-1 py-3 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50',
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-500 shadow-lg shadow-red-600/20'
                : 'bg-[#7c3aed] hover:bg-[#6d28d9] shadow-lg shadow-[#7c3aed]/20'
            )}
          >
            {loading ? 'Traitement...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
