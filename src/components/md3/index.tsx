import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface MdButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
}

export const MdButton: React.FC<MdButtonProps> = ({
  variant = 'filled',
  size = 'md',
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2';

  const sizes: Record<ButtonSize, string> = {
    sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-[var(--nb-radius-sm)]',
    md: 'min-h-[40px] px-4 py-2 text-sm rounded-[var(--nb-radius-md)]',
    lg: 'min-h-[46px] px-5 py-2.5 text-sm rounded-[var(--nb-radius-lg)]',
  };

  const variants: Record<ButtonVariant, string> = {
    filled:
      'bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:brightness-110 active:scale-[0.98]',
    tonal:
      'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] hover:brightness-95 active:scale-[0.98]',
    outlined:
      'border border-[var(--md-outline)] text-[var(--md-on-surface)] bg-transparent hover:bg-[var(--md-surface-container)]',
    text: 'text-[var(--md-primary)] bg-transparent hover:bg-[var(--md-surface-container)]',
    danger:
      'bg-[var(--md-error-container)] text-[var(--md-on-error-container)] hover:brightness-95',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {icon && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </button>
  );
};

interface MdIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  size?: 'sm' | 'md';
}

export const MdIconButton: React.FC<MdIconButtonProps> = ({
  label,
  active = false,
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const dim = size === 'sm' ? 'min-w-[36px] min-h-[36px]' : 'min-w-[40px] min-h-[40px]';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center rounded-[var(--nb-radius-sm)] transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-40 disabled:pointer-events-none ${dim} ${
        active
          ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
          : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface MdFabProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
}

export const MdExtendedFab: React.FC<MdFabProps> = ({
  icon,
  label,
  className = '',
  ...rest
}) => (
  <button
    type="button"
    className={`inline-flex items-center gap-2.5 h-12 px-5 rounded-[var(--nb-radius-lg)] bg-[var(--md-primary)] text-[var(--md-on-primary)] font-medium text-sm shadow-sm hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 ${className}`}
    {...rest}
  >
    {icon}
    <span>{label}</span>
  </button>
);

interface MdDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const MdDialog: React.FC<MdDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col bg-[var(--md-surface)] text-[var(--md-on-surface)] rounded-[var(--nb-radius-xl)] border border-[var(--md-outline-variant)] shadow-xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3 border-b border-[var(--md-outline-variant)]">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-snug text-[var(--md-on-surface)]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <MdIconButton label="閉じる" onClick={onClose}>
            <X className="w-5 h-5" />
          </MdIconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 px-6 py-3.5 border-t border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface MdBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const MdBottomSheet: React.FC<MdBottomSheetProps> = ({
  open,
  onClose,
  title,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-h-[82vh] flex flex-col bg-[var(--md-surface)] text-[var(--md-on-surface)] rounded-t-[24px] border-t border-[var(--md-outline-variant)] shadow-2xl overflow-hidden">
        <div className="flex flex-col items-center pt-2.5 pb-2 px-4 border-b border-[var(--md-outline-variant)]">
          <div className="w-10 h-1 rounded-full bg-[var(--md-outline)] mb-2" />
          <div className="w-full flex items-center justify-between">
            <h3 className="text-base font-semibold">{title}</h3>
            <MdIconButton label="パネルを閉じる" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </MdIconButton>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export function MdSegmentedButton<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center p-1 rounded-[var(--nb-radius-md)] bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)]"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 text-xs font-medium rounded-[var(--nb-radius-sm)] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[var(--md-surface)] text-[var(--md-on-surface)] shadow-xs'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface MdMenuProps {
  trigger: React.ReactNode;
  items: Array<{
    label: string;
    icon?: React.ReactNode;
    danger?: boolean;
    disabled?: boolean;
    onClick: () => void;
  }>;
  align?: 'left' | 'right';
}

export const MdMenu: React.FC<MdMenuProps> = ({ trigger, items, align = 'right' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="relative inline-block" ref={ref}>
      <div onClick={() => setOpen((v) => !v)}>{trigger}</div>
      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1.5 min-w-[196px] py-1.5 rounded-[var(--nb-radius-md)] bg-[var(--md-surface)] border border-[var(--md-outline-variant)] shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item, idx) => (
            <button
              key={idx}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer disabled:opacity-40 ${
                item.danger
                  ? 'text-[var(--md-error)] hover:bg-[var(--md-error-container)]/40'
                  : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)]'
              }`}
            >
              {item.icon && <span className="shrink-0 opacity-80">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export interface SnackbarMessage {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'error' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

export const MdSnackbar: React.FC<{
  message: SnackbarMessage | null;
  onDismiss: () => void;
}> = ({ message, onDismiss }) => {
  if (!message) return null;
  const toneClass =
    message.tone === 'error'
      ? 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)] border-[var(--md-error)]/30'
      : message.tone === 'warning'
      ? 'bg-[var(--md-warning-container)] text-[var(--md-on-surface)] border-[var(--md-warning)]/30'
      : 'bg-[var(--md-on-surface)] text-[var(--md-surface)] border-transparent';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-[var(--nb-radius-md)] border shadow-lg max-w-[92vw] sm:max-w-md ${toneClass}`}
    >
      <span className="text-sm font-medium">{message.text}</span>
      {message.actionLabel && message.onAction && (
        <button
          type="button"
          onClick={() => {
            message.onAction?.();
            onDismiss();
          }}
          className="text-xs font-semibold underline cursor-pointer shrink-0"
        >
          {message.actionLabel}
        </button>
      )}
      <button
        type="button"
        aria-label="通知を閉じる"
        onClick={onDismiss}
        className="opacity-75 hover:opacity-100 cursor-pointer shrink-0 p-1"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const MdProgressBar: React.FC<{ value: number; max?: number; label?: string }> = ({
  value,
  max = 100,
  label,
}) => {
  const pct = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between text-xs text-[var(--md-on-surface-variant)] mb-1">
          <span>{label}</span>
          <span className="tabular-nums">{Math.round(pct)}%</span>
        </div>
      )}
      <div className="w-full h-2 rounded-full bg-[var(--md-surface-variant)] overflow-hidden">
        <div
          className="h-full bg-[var(--md-primary)] transition-all duration-200 rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
