import React, { useEffect } from 'react';

export default function ConfirmDeleteModal({
  isOpen,
  title = 'Are you sure you want to delete this item?',
  description = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDark = true,
  onCancel,
  onConfirm
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      onClick={() => onCancel?.()}
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[390px] rounded-[16px] border p-5 shadow-2xl space-y-5 ${
          isDark
            ? 'bg-[#101927] border-[#2a394e] text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="space-y-1.5">
          <h3 className="text-[16px] font-bold leading-snug tracking-tight">
            {title}
          </h3>
          {description && (
            <p className={`text-[13px] leading-relaxed ${isDark ? 'text-[#aebdd0]' : 'text-slate-600'}`}>
              {description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => onCancel?.()}
            className={`min-h-[42px] px-5 rounded-[9px] border text-[13px] font-bold inline-flex items-center justify-center cursor-pointer active:scale-98 transition-all ${
              isDark
                ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] text-white hover:brightness-115'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={() => onConfirm?.()}
            className={`min-h-[42px] px-5 rounded-[9px] border text-[13px] font-bold inline-flex items-center justify-center cursor-pointer active:scale-98 transition-all ${
              isDark
                ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] text-[#ff7569] hover:border-rose-500/60 hover:brightness-115'
                : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
