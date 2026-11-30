import React, { useEffect, useState } from 'react';
import { MdButton, MdDialog } from '../../components/md3';

interface LinkUrlModalProps {
  open: boolean;
  initialUrl: string;
  onClose: () => void;
  onConfirm: (url: string) => void;
  onRemove?: () => void;
}

export const LinkUrlModal: React.FC<LinkUrlModalProps> = ({
  open,
  initialUrl,
  onClose,
  onConfirm,
  onRemove,
}) => {
  const [url, setUrl] = useState(initialUrl);

  useEffect(() => {
    if (open) setUrl(initialUrl || 'https://');
  }, [open, initialUrl]);

  return (
    <MdDialog
      open={open}
      onClose={onClose}
      title="Webリンクを設定"
      maxWidthClass="max-w-md"
      footer={
        <div className="flex w-full items-center justify-between">
          <div>
            {initialUrl && onRemove && (
              <MdButton
                variant="text"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
              >
                リンク解除
              </MdButton>
            )}
          </div>
          <div className="flex items-center gap-2">
            <MdButton variant="text" onClick={onClose}>
              キャンセル
            </MdButton>
            <MdButton
              variant="filled"
              disabled={!url.trim()}
              onClick={() => {
                onConfirm(url.trim());
                onClose();
              }}
            >
              適用する
            </MdButton>
          </div>
        </div>
      }
    >
      <div>
        <label
          htmlFor="notebase-link-url"
          className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1.5"
        >
          リンク先URL
        </label>
        <input
          id="notebase-link-url"
          type="url"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && url.trim()) {
              e.preventDefault();
              onConfirm(url.trim());
              onClose();
            }
          }}
          placeholder="https://example.com"
          className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--md-primary)]"
        />
      </div>
    </MdDialog>
  );
};
