import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { ResponsiveModal } from './ResponsiveModal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  subtitle?: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  isLoading?: boolean;
  icon?: ReactNode;
}

/** Modal konfirmasi yang dapat dipakai ulang untuk tindakan destruktif maupun penting. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  subtitle = 'Konfirmasi Tindakan',
  description,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  confirmVariant = 'danger',
  isLoading = false,
  icon,
}: ConfirmDialogProps) {
  return (
    <ResponsiveModal
      open={open}
      onClose={() => {
        if (!isLoading) onClose();
      }}
      title={title}
      subtitle={subtitle}
    >
      <div className="space-y-5">
        <div
          className={`flex items-start gap-3.5 rounded-2xl border p-4 ${
            confirmVariant === 'danger'
              ? 'border-[#C53929]/15 bg-[#C53929]/5'
              : 'border-[#174C38]/15 bg-[#174C38]/5'
          }`}
        >
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              confirmVariant === 'danger'
                ? 'bg-[#C53929]/10 text-[#C53929]'
                : 'bg-[#174C38]/10 text-[#174C38]'
            }`}
          >
            {icon ?? <AlertTriangle className="h-5 w-5" />}
          </div>
          <div className="text-sm leading-relaxed text-[#45504A]">
            {description ?? 'Tindakan ini tidak dapat dibatalkan setelah dilanjutkan.'}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
            className="w-full sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={() => void onConfirm()}
            isLoading={isLoading}
            className="w-full sm:w-auto"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
