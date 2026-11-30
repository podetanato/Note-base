import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { MdIconButton } from '../components/md3';
import { useApp } from '../store/AppContext';
import { buildLinkGraph } from '../utils/noteAnalysis';

interface NodePos {
  x: number;
  y: number;
}

export const GraphView: React.FC = () => {
  const { activeNotes, folders, tags, openNote } = useApp();

  const [folderFilter, setFolderFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [onlyConnected, setOnlyConnected] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [positions, setPositions] = useState<Record<string, NodePos>>({});

  const draggingNodeRef = useRef<{ id: string; startX: number; startY: number } | null>(null);
  const panningRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const graph = useMemo(
    () =>
      buildLinkGraph(activeNotes, {
        folderId: folderFilter || null,
        tagId: tagFilter || null,
        onlyConnected,
      }),
    [activeNotes, folderFilter, tagFilter, onlyConnected]
  );

  // Initialize deterministic layout positions when graph nodes change
  useEffect(() => {
    setPositions((prev) => {
      const next: Record<string, NodePos> = { ...prev };
      const count = graph.nodes.length;
      const cx = 420;
      const cy = 280;
      const radius = Math.min(220, Math.max(90, count * 22));
      graph.nodes.forEach((node, i) => {
        if (!next[node.id]) {
          const angle = (i / Math.max(1, count)) * Math.PI * 2;
          next[node.id] = {
            x: cx + Math.cos(angle) * radius,
            y: cy + Math.sin(angle) * radius,
          };
        }
      });
      return next;
    });
  }, [graph.nodes]);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <header className="px-4 sm:px-6 py-3.5 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">リンクグラフ</h1>
          <p className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
            ノード {graph.nodes.length}件 · リンク {graph.edges.length}本（ノードをクリックでノートを開く）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="フォルダで絞り込み"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="h-8 px-2 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]"
          >
            <option value="">全フォルダ</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="タグで絞り込み"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="h-8 px-2 rounded-[var(--nb-radius-sm)] border border-[var(--md-outline-variant)] bg-[var(--md-surface-low)]"
          >
            <option value="">全タグ</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyConnected}
              onChange={(e) => setOnlyConnected(e.target.checked)}
              className="accent-[var(--md-primary)]"
            />
            <span>リンクのあるノートのみ</span>
          </label>

          <div className="flex items-center gap-1 pl-2 border-l border-[var(--md-outline-variant)]">
            <MdIconButton
              label="拡大"
              size="sm"
              onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))}
            >
              <ZoomIn className="w-4 h-4" />
            </MdIconButton>
            <MdIconButton
              label="縮小"
              size="sm"
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
            >
              <ZoomOut className="w-4 h-4" />
            </MdIconButton>
            <MdIconButton label="全体表示" size="sm" onClick={handleResetView}>
              <Maximize2 className="w-4 h-4" />
            </MdIconButton>
          </div>
        </div>
      </header>

      <div className="relative flex-1 bg-[var(--md-background)] overflow-hidden">
        {graph.nodes.length === 0 ? (
          <div className="h-full flex items-center justify-center p-6 text-center text-sm text-[var(--md-on-surface-variant)]">
            表示できるノードがありません。ノートを作成したり、ノート間にリンクを挿入したりするとここにつながりが表示されます。
          </div>
        ) : (
          <svg
            data-testid="link-graph-svg"
            viewBox="0 0 840 560"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full cursor-grab active:cursor-grabbing select-none"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-graph-node]')) return;
              panningRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (draggingNodeRef.current) {
                const { id } = draggingNodeRef.current;
                const dx = (e.clientX - draggingNodeRef.current.startX) / zoom;
                const dy = (e.clientY - draggingNodeRef.current.startY) / zoom;
                draggingNodeRef.current.startX = e.clientX;
                draggingNodeRef.current.startY = e.clientY;
                setPositions((prev) => {
                  const cur = prev[id] ?? { x: 420, y: 280 };
                  return { ...prev, [id]: { x: cur.x + dx, y: cur.y + dy } };
                });
              } else if (panningRef.current) {
                setPan({
                  x: panningRef.current.origX + (e.clientX - panningRef.current.startX),
                  y: panningRef.current.origY + (e.clientY - panningRef.current.startY),
                });
              }
            }}
            onPointerUp={() => {
              draggingNodeRef.current = null;
              panningRef.current = null;
            }}
          >
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Edges */}
              {graph.edges.map((edge, idx) => {
                const from = positions[edge.source];
                const to = positions[edge.target];
                if (!from || !to) return null;
                return (
                  <line
                    key={`${edge.source}-${edge.target}-${idx}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="var(--md-outline)"
                    strokeWidth={1.75}
                    strokeOpacity={0.75}
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((node) => {
                const pos = positions[node.id] ?? { x: 420, y: 280 };
                const r = Math.min(24, 11 + node.linkCount * 2.5);
                return (
                  <g
                    key={node.id}
                    data-graph-node={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      draggingNodeRef.current = {
                        id: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                      };
                    }}
                    onClick={() => openNote(node.id)}
                  >
                    <circle
                      r={r}
                      fill={
                        node.linkCount > 0 ? 'var(--md-primary)' : 'var(--md-secondary)'
                      }
                      stroke="var(--md-surface)"
                      strokeWidth={2.5}
                    />
                    <text
                      y={r + 16}
                      textAnchor="middle"
                      fill="var(--md-on-surface)"
                      fontSize={12}
                      fontWeight={600}
                    >
                      {node.title.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
};
