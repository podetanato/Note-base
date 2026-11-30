import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import 'mathlive';
import { Copy } from 'lucide-react';
import { MdButton, MdDialog, MdSegmentedButton } from '../../components/md3';
import { useApp } from '../../store/AppContext';

const MATH_PRESETS = [
  { label: '分数', latex: '\\frac{a}{b}', display: 'a/b' },
  { label: '平方根', latex: '\\sqrt{x}', display: '√x' },
  { label: 'べき乗', latex: 'x^{2}', display: 'x²' },
  { label: '添字', latex: 'a_{n}', display: 'aₙ' },
  { label: '積分', latex: '\\int_{a}^{b} f(x)\\,dx', display: '∫ f(x)dx' },
  { label: '総和', latex: '\\sum_{i=1}^{n} x_i', display: 'Σ xᵢ' },
  { label: '極限', latex: '\\lim_{x \\to \\infty}', display: 'lim' },
  { label: '行列', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', display: '(行列)' },
  { label: '±', latex: '\\pm', display: '±' },
  { label: '×', latex: '\\times', display: '×' },
  { label: '÷', latex: '\\div', display: '÷' },
  { label: '≠', latex: '\\neq', display: '≠' },
  { label: '≤', latex: '\\leq', display: '≤' },
  { label: '≥', latex: '\\geq', display: '≥' },
  { label: 'π', latex: '\\pi', display: 'π' },
  { label: 'θ', latex: '\\theta', display: 'θ' },
  { label: '∞', latex: '\\infty', display: '∞' },
  { label: '→', latex: '\\rightarrow', display: '→' },
];

interface MathInputModalProps {
  open: boolean;
  initialLatex: string;
  initialBlock: boolean;
  isEditing: boolean;
  onClose: () => void;
  onConfirm: (latex: string, isBlock: boolean) => void;
}

export const MathInputModal: React.FC<MathInputModalProps> = ({
  open,
  initialLatex,
  initialBlock,
  isEditing,
  onClose,
  onConfirm,
}) => {
  const { notify } = useApp();
  const [latex, setLatex] = useState(initialLatex);
  const [mode, setMode] = useState<'inline' | 'block'>(initialBlock ? 'block' : 'inline');
  const mathFieldRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setLatex(initialLatex || '');
      setMode(initialBlock ? 'block' : 'inline');
    }
  }, [open, initialLatex, initialBlock]);

  useEffect(() => {
    if (!open) return;
    const el = mathFieldRef.current as (HTMLElement & { value?: string }) | null;
    if (!el) return;
    if (el.value !== latex) {
      el.value = latex;
    }
    const onInput = () => {
      setLatex(el.value ?? '');
    };
    el.addEventListener('input', onInput);
    return () => el.removeEventListener('input', onInput);
  }, [open]);

  const previewHtml = useMemo(() => {
    try {
      return katex.renderToString(latex || '\\text{数式を入力してください}', {
        displayMode: mode === 'block',
        throwOnError: false,
      });
    } catch {
      return '<span class="text-red-500 text-xs">数式の構文を確認してください</span>';
    }
  }, [latex, mode]);

  const insertSymbol = (snippet: string) => {
    const next = latex ? `${latex} ${snippet}` : snippet;
    setLatex(next);
    const el = mathFieldRef.current as (HTMLElement & { value?: string }) | null;
    if (el) el.value = next;
  };

  return (
    <MdDialog
      open={open}
      onClose={onClose}
      title={isEditing ? '数式を編集' : '数式を挿入'}
      subtitle="ボタンや視覚エディタで直感的に数式を作成できます"
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <MdButton variant="text" onClick={onClose}>
            キャンセル
          </MdButton>
          <MdButton
            variant="filled"
            disabled={!latex.trim()}
            onClick={() => onConfirm(latex.trim(), mode === 'block')}
          >
            {isEditing ? '更新する' : '挿入する'}
          </MdButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MdSegmentedButton
            ariaLabel="数式の表示形式"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'inline', label: '文章中に埋め込む' },
              { value: 'block', label: '独立した数式ブロック' },
            ]}
          />
          <MdButton
            variant="outlined"
            size="sm"
            icon={<Copy className="w-3.5 h-3.5" />}
            onClick={() => {
              navigator.clipboard?.writeText(latex);
              notify('数式をコピーしました', 'info');
            }}
          >
            LaTeXをコピー
          </MdButton>
        </div>

        {/* Visual MathLive field */}
        <div>
          <label className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1.5">
            ビジュアル数式入力（クリックして直接入力も可能）
          </label>
          <div className="rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] px-3 py-2">
            {/* @ts-expect-error math-field is a MathLive web component */}
            <math-field
              ref={mathFieldRef}
              style={{
                width: '100%',
                minHeight: '46px',
                fontSize: '1.15rem',
                background: 'transparent',
                color: 'var(--md-on-surface)',
              }}
            />
          </div>
        </div>

        {/* Beginner-friendly Symbol Buttons */}
        <div>
          <div className="text-xs font-medium text-[var(--md-on-surface-variant)] mb-1.5">
            よく使う記号・テンプレート（タップで追加）
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
            {MATH_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => insertSymbol(p.latex)}
                title={p.label}
                className="min-h-[36px] px-2 py-1 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:bg-[var(--md-surface-container)] text-xs font-medium cursor-pointer"
              >
                {p.display}
              </button>
            ))}
          </div>
        </div>

        {/* Direct LaTeX fallback/precision input */}
        <div>
          <label
            htmlFor="notebase-latex-input"
            className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
          >
            数式コード（LaTeX）
          </label>
          <textarea
            id="notebase-latex-input"
            rows={2}
            value={latex}
            onChange={(e) => {
              setLatex(e.target.value);
              const el = mathFieldRef.current as (HTMLElement & { value?: string }) | null;
              if (el) el.value = e.target.value;
            }}
            placeholder="例: a^2 + b^2 = c^2"
            className="w-full rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-sm font-mono focus:outline-none focus:border-[var(--md-primary)]"
          />
        </div>

        {/* Live KaTeX Preview */}
        <div>
          <div className="text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
            プレビュー
          </div>
          <div className="min-h-[72px] flex items-center justify-center p-4 rounded-[var(--nb-radius-md)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] overflow-x-auto">
            <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
          </div>
        </div>
      </div>
    </MdDialog>
  );
};
