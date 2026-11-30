import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  HardDrive,
  Heading1,
  ImagePlus,
  PenLine,
  ShieldAlert,
} from 'lucide-react';
import { MdButton, MdDialog } from '../components/md3';
import { useApp } from '../store/AppContext';

const STEPS = [
  {
    title: '1. ノートを作る',
    icon: <BookOpen className="w-6 h-6 text-[var(--md-primary)]" />,
    body: '画面左上の「新しいノート」またはホーム画面のボタンから、いつでも新しいノートを作成できます。授業ノート、アイデア帳、議事録など自由に使えます。',
  },
  {
    title: '2. 文章を書く',
    icon: <PenLine className="w-6 h-6 text-[var(--md-primary)]" />,
    body: 'WordやGoogleドキュメントのようにそのまま文字を入力できます。Enterで次の段落、Shift+Enterで段落内改行ができます。Markdown記号を覚える必要はありません。',
  },
  {
    title: '3. 見出しを付ける',
    icon: <Heading1 className="w-6 h-6 text-[var(--md-primary)]" />,
    body: 'ツールバーの「通常段落」メニューから「見出し 1〜3」を選ぶだけで見出しになります。書く前でも書いた後でも切り替えられ、右パネルの目次にも自動反映されます。',
  },
  {
    title: '4. 画像や表・数式を入れる',
    icon: <ImagePlus className="w-6 h-6 text-[var(--md-primary)]" />,
    body: 'ツールバーの「挿入」から画像・表・数式・コードブロック・添付ファイルを追加できます。画像はドラッグ＆ドロップやコピー＆ペーストでも貼り付けられます。',
  },
  {
    title: '5. フォルダ・タグ・リンクで整理する',
    icon: <FolderKanban className="w-6 h-6 text-[var(--md-primary)]" />,
    body: '階層フォルダやタグで整理したり、ノート同士をリンクでつないだりできます。つながりは「リンクグラフ」や右パネルの「バックリンク」で確認できます。',
  },
  {
    title: '6. 自動保存とバックアップについて',
    icon: <HardDrive className="w-6 h-6 text-[var(--md-primary)]" />,
    body: '入力した内容はブラウザ内（IndexedDB）へ自動的に保存されます。アカウント登録も外部送信もありませんが、ブラウザの履歴やサイトデータを削除すると消える可能性があるため、大切なノートは「バックアップと復元」から定期的にファイル保存してください。',
  },
];

export const OnboardingModal: React.FC = () => {
  const { showOnboarding, setShowOnboarding, updateSettings, handleCreateNote } = useApp();
  const [step, setStep] = useState(0);

  if (!showOnboarding) return null;

  const finish = async (createFirst = false) => {
    await updateSettings({ onboardingCompleted: true });
    setShowOnboarding(false);
    setStep(0);
    if (createFirst) {
      await handleCreateNote();
    }
  };

  const current = STEPS[step];

  return (
    <MdDialog
      open={showOnboarding}
      onClose={() => finish(false)}
      title="NOTEBASE へようこそ"
      subtitle="完全ローカル完結型ビジュアルノート環境"
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <MdButton variant="text" onClick={() => finish(false)}>
            スキップ
          </MdButton>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <MdButton
                variant="outlined"
                icon={<ChevronLeft className="w-4 h-4" />}
                onClick={() => setStep((s) => s - 1)}
              >
                戻る
              </MdButton>
            )}
            {step < STEPS.length - 1 ? (
              <MdButton
                variant="filled"
                onClick={() => setStep((s) => s + 1)}
              >
                <span>次へ</span>
                <ChevronRight className="w-4 h-4" />
              </MdButton>
            ) : (
              <MdButton variant="filled" onClick={() => finish(true)}>
                最初のノートを作成して始める
              </MdButton>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Step Progress Indicators */}
        <div className="flex items-center gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              aria-label={`ステップ ${idx + 1}`}
              onClick={() => setStep(idx)}
              className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                idx <= step ? 'bg-[var(--md-primary)]' : 'bg-[var(--md-surface-variant)]'
              }`}
            />
          ))}
        </div>

        <div className="p-5 rounded-[var(--nb-radius-lg)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)] space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[var(--nb-radius-md)] bg-[var(--md-primary-container)] flex items-center justify-center shrink-0">
              {current.icon}
            </div>
            <h3 className="text-base font-bold text-[var(--md-on-surface)]">{current.title}</h3>
          </div>
          <p className="text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
            {current.body}
          </p>
        </div>

        {/* Always show concise local storage privacy & safety notice on step 0 & final */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--nb-radius-md)] bg-[var(--md-warning-container)]/40 border border-[var(--md-outline-variant)] text-xs text-[var(--md-on-surface)]">
          <ShieldAlert className="w-4 h-4 text-[var(--md-warning)] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>データの保存場所について：</strong>
            NOTEBASEのノート・画像・添付ファイルはすべてお使いのブラウザ内に保存され、外部サーバーには一切送信されません。ブラウザのデータ削除や端末故障に備え、定期的にバックアップファイルを保存することをおすすめします。
          </p>
        </div>
      </div>
    </MdDialog>
  );
};
