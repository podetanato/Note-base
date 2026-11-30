import type { Asset, Note, TiptapNode } from '../types/models';
import { extractPlainText } from './noteAnalysis';

export interface ExportContext {
  notesById?: Map<string, Note>;
  assetsById?: Map<string, Asset>;
  assetUrlMap?: Map<string, string>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(nodes: TiptapNode[] | undefined, ctx: ExportContext): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'text') {
        let out = node.text ?? '';
        const marks = node.marks ?? [];
        for (const mark of marks) {
          if (mark.type === 'code') out = `\`${out}\``;
          else if (mark.type === 'bold') out = `**${out}**`;
          else if (mark.type === 'italic') out = `*${out}*`;
          else if (mark.type === 'strike') out = `~~${out}~~`;
          else if (mark.type === 'underline') out = `<u>${out}</u>`;
          else if (mark.type === 'link') {
            const href = String(mark.attrs?.href ?? '');
            out = `[${out}](${href})`;
          }
        }
        return out;
      }
      if (node.type === 'hardBreak') return '  \n';
      if (node.type === 'mathInline') {
        const latex = String(node.attrs?.latex ?? '');
        return `$${latex}$`;
      }
      if (node.type === 'noteLink') {
        const noteId = String(node.attrs?.noteId ?? '');
        const linked = ctx.notesById?.get(noteId);
        const label = linked?.title || String(node.attrs?.label ?? 'ノートリンク');
        return `[[${label}]]`;
      }
      return '';
    })
    .join('');
}

function renderBlockMarkdown(
  node: TiptapNode,
  ctx: ExportContext,
  depth = 0
): string {
  const indent = '  '.repeat(depth);
  switch (node.type) {
    case 'doc':
      return (node.content ?? [])
        .map((c) => renderBlockMarkdown(c, ctx, depth))
        .filter((s) => s !== '')
        .join('\n\n');
    case 'paragraph':
      return renderInlineMarkdown(node.content, ctx);
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `${'#'.repeat(level)} ${renderInlineMarkdown(node.content, ctx)}`;
    }
    case 'blockquote':
      return (node.content ?? [])
        .map((c) =>
          renderBlockMarkdown(c, ctx, depth)
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n')
        )
        .join('\n');
    case 'codeBlock': {
      const lang = String(node.attrs?.language ?? '');
      const code = (node.content ?? []).map((c) => c.text ?? '').join('');
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    case 'bulletList':
      return (node.content ?? [])
        .map((item) => {
          const inner = (item.content ?? [])
            .map((c, idx) =>
              idx === 0
                ? `${indent}- ${renderBlockMarkdown(c, ctx, depth)}`
                : renderBlockMarkdown(c, ctx, depth + 1)
            )
            .join('\n');
          return inner;
        })
        .join('\n');
    case 'orderedList':
      return (node.content ?? [])
        .map((item, i) => {
          const inner = (item.content ?? [])
            .map((c, idx) =>
              idx === 0
                ? `${indent}${i + 1}. ${renderBlockMarkdown(c, ctx, depth)}`
                : renderBlockMarkdown(c, ctx, depth + 1)
            )
            .join('\n');
          return inner;
        })
        .join('\n');
    case 'taskList':
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked);
          const inner = (item.content ?? [])
            .map((c, idx) =>
              idx === 0
                ? `${indent}- [${checked ? 'x' : ' '}] ${renderBlockMarkdown(c, ctx, depth)}`
                : renderBlockMarkdown(c, ctx, depth + 1)
            )
            .join('\n');
          return inner;
        })
        .join('\n');
    case 'table': {
      const rows = node.content ?? [];
      if (rows.length === 0) return '';
      const matrix = rows.map((row) =>
        (row.content ?? []).map((cell) =>
          (cell.content ?? [])
            .map((c: TiptapNode) => renderBlockMarkdown(c, ctx, 0))
            .join(' ')
            .replace(/\|/g, '\\|')
            .replace(/\n+/g, ' ')
        )
      );
      const header = `| ${matrix[0].join(' | ')} |`;
      const sep = `| ${matrix[0].map(() => '---').join(' | ')} |`;
      const body = matrix.slice(1).map((r) => `| ${r.join(' | ')} |`);
      return [header, sep, ...body].join('\n');
    }
    case 'mathBlock': {
      const latex = String(node.attrs?.latex ?? '');
      return `$$\n${latex}\n$$`;
    }
    case 'calloutBlock': {
      const kind = String(node.attrs?.kind ?? 'info');
      const label = kind === 'warning' ? '注意' : kind === 'important' ? '重要' : '情報';
      const inner = (node.content ?? [])
        .map((c) => renderBlockMarkdown(c, ctx, 0))
        .join('\n');
      return `> **【${label}】**\n` + inner.split('\n').map((l) => `> ${l}`).join('\n');
    }
    case 'collapsibleBlock': {
      const title = String(node.attrs?.title ?? '詳細');
      const inner = (node.content ?? [])
        .map((c) => renderBlockMarkdown(c, ctx, 0))
        .join('\n\n');
      return `<details>\n<summary>${escapeHtml(title)}</summary>\n\n${inner}\n\n</details>`;
    }
    case 'imageBlock': {
      const assetId = String(node.attrs?.assetId ?? '');
      const caption = String(node.attrs?.caption ?? '');
      const asset = ctx.assetsById?.get(assetId);
      const url = ctx.assetUrlMap?.get(assetId) || `assets/${asset?.fileName || assetId}`;
      return `![${caption || asset?.fileName || '画像'}](${url})`;
    }
    case 'attachmentBlock': {
      const assetId = String(node.attrs?.assetId ?? '');
      const fileName = String(node.attrs?.fileName ?? '添付ファイル');
      const url = ctx.assetUrlMap?.get(assetId) || `assets/${fileName}`;
      return `[添付: ${fileName}](${url})`;
    }
    case 'syncBlock': {
      const sourceNoteId = String(node.attrs?.sourceNoteId ?? '');
      const blockId = String(node.attrs?.blockId ?? '');
      const sourceNote = ctx.notesById?.get(sourceNoteId);
      return `<!-- NOTEBASE 同期参照: ${sourceNote?.title ?? sourceNoteId} (${blockId}) -->`;
    }
    default:
      return '';
  }
}

export function noteToMarkdown(note: Note, ctx: ExportContext = {}): string {
  const titleLine = `# ${note.title || '無題のノート'}`;
  const body = renderBlockMarkdown(note.contentJson, ctx);
  return body ? `${titleLine}\n\n${body}\n` : `${titleLine}\n`;
}

function renderInlineHtml(nodes: TiptapNode[] | undefined, ctx: ExportContext): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'text') {
        let out = escapeHtml(node.text ?? '');
        const marks = node.marks ?? [];
        for (const mark of marks) {
          if (mark.type === 'code') out = `<code>${out}</code>`;
          else if (mark.type === 'bold') out = `<strong>${out}</strong>`;
          else if (mark.type === 'italic') out = `<em>${out}</em>`;
          else if (mark.type === 'underline') out = `<u>${out}</u>`;
          else if (mark.type === 'strike') out = `<s>${out}</s>`;
          else if (mark.type === 'link') {
            const href = escapeHtml(String(mark.attrs?.href ?? ''));
            out = `<a href="${href}" target="_blank" rel="noopener noreferrer">${out}</a>`;
          } else if (mark.type === 'highlight') {
            const color = escapeHtml(String(mark.attrs?.color ?? '#FEF08A'));
            out = `<mark style="background:${color};padding:0 2px;border-radius:3px;">${out}</mark>`;
          } else if (mark.type === 'textStyle') {
            const styles: string[] = [];
            if (mark.attrs?.color) styles.push(`color:${escapeHtml(String(mark.attrs.color))}`);
            if (mark.attrs?.fontSize) styles.push(`font-size:${escapeHtml(String(mark.attrs.fontSize))}`);
            if (styles.length > 0) out = `<span style="${styles.join(';')}">${out}</span>`;
          }
        }
        return out;
      }
      if (node.type === 'hardBreak') return '<br />';
      if (node.type === 'mathInline') {
        const latex = escapeHtml(String(node.attrs?.latex ?? ''));
        return `<code class="math-inline">$${latex}$</code>`;
      }
      if (node.type === 'noteLink') {
        const noteId = String(node.attrs?.noteId ?? '');
        const linked = ctx.notesById?.get(noteId);
        const label = escapeHtml(linked?.title || String(node.attrs?.label ?? 'ノートリンク'));
        return `<span class="note-link">${label}</span>`;
      }
      return '';
    })
    .join('');
}

function renderBlockHtml(node: TiptapNode, ctx: ExportContext): string {
  switch (node.type) {
    case 'doc':
      return (node.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('\n');
    case 'paragraph': {
      const align = node.attrs?.textAlign ? ` style="text-align:${escapeHtml(String(node.attrs.textAlign))}"` : '';
      return `<p${align}>${renderInlineHtml(node.content, ctx) || '&nbsp;'}</p>`;
    }
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      const id = node.attrs?.id ? ` id="${escapeHtml(String(node.attrs.id))}"` : '';
      return `<h${level}${id}>${renderInlineHtml(node.content, ctx)}</h${level}>`;
    }
    case 'blockquote':
      return `<blockquote>${(node.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('\n')}</blockquote>`;
    case 'codeBlock': {
      const lang = escapeHtml(String(node.attrs?.language ?? 'text'));
      const code = escapeHtml((node.content ?? []).map((c) => c.text ?? '').join(''));
      return `<pre><code class="language-${lang}">${code}</code></pre>`;
    }
    case 'horizontalRule':
      return '<hr />';
    case 'bulletList':
      return `<ul>${(node.content ?? []).map((li) => `<li>${(li.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('')}</li>`).join('')}</ul>`;
    case 'orderedList':
      return `<ol>${(node.content ?? []).map((li) => `<li>${(li.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('')}</li>`).join('')}</ol>`;
    case 'taskList':
      return `<ul class="task-list">${(node.content ?? [])
        .map((li) => {
          const checked = Boolean(li.attrs?.checked);
          return `<li><input type="checkbox" disabled ${checked ? 'checked' : ''} /> ${(li.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('')}</li>`;
        })
        .join('')}</ul>`;
    case 'table':
      return `<table>${(node.content ?? [])
        .map(
          (row) =>
            `<tr>${(row.content ?? [])
              .map((cell) => {
                const tag = cell.type === 'tableHeader' ? 'th' : 'td';
                return `<${tag}>${(cell.content ?? []).map((c: TiptapNode) => renderBlockHtml(c, ctx)).join('')}</${tag}>`;
              })
              .join('')}</tr>`
        )
        .join('')}</table>`;
    case 'mathBlock': {
      const latex = escapeHtml(String(node.attrs?.latex ?? ''));
      return `<div class="math-block">$$${latex}$$</div>`;
    }
    case 'calloutBlock': {
      const kind = String(node.attrs?.kind ?? 'info');
      const label = kind === 'warning' ? '注意' : kind === 'important' ? '重要' : '情報';
      return `<div class="callout callout-${escapeHtml(kind)}"><strong>${label}</strong>${(node.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('')}</div>`;
    }
    case 'collapsibleBlock': {
      const title = escapeHtml(String(node.attrs?.title ?? '詳細'));
      return `<details open><summary>${title}</summary>${(node.content ?? []).map((c) => renderBlockHtml(c, ctx)).join('')}</details>`;
    }
    case 'imageBlock': {
      const assetId = String(node.attrs?.assetId ?? '');
      const caption = escapeHtml(String(node.attrs?.caption ?? ''));
      const width = Number(node.attrs?.width ?? 100);
      const url = escapeHtml(ctx.assetUrlMap?.get(assetId) || '');
      return `<figure><img src="${url}" alt="${caption}" style="max-width:${width}%" />${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
    }
    case 'attachmentBlock': {
      const fileName = escapeHtml(String(node.attrs?.fileName ?? '添付ファイル'));
      return `<p class="attachment">添付ファイル: ${fileName}</p>`;
    }
    default:
      return '';
  }
}

export function noteToHtml(note: Note, ctx: ExportContext = {}): string {
  const title = escapeHtml(note.title || '無題のノート');
  const body = renderBlockHtml(note.contentJson, ctx);
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { font-family: "Noto Sans JP", system-ui, sans-serif; line-height: 1.75; color: #1a1c24; background: #f8f9ff; margin: 0; padding: 32px 16px; }
    main { max-width: 780px; margin: 0 auto; background: #ffffff; padding: 40px; border-radius: 20px; border: 1px solid #e0e3ee; }
    h1.doc-title { font-size: 2rem; margin-top: 0; border-bottom: 1px solid #e0e3ee; padding-bottom: 12px; }
    pre { background: #f3f4fc; padding: 16px; border-radius: 12px; overflow-x: auto; font-family: monospace; }
    blockquote, .callout { background: #f3f4fc; border: 1px solid #e0e3ee; border-radius: 12px; padding: 12px 16px; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #d2d6e4; padding: 8px 12px; text-align: left; }
    th { background: #eceef7; }
    img { height: auto; border-radius: 12px; display: block; }
    .task-list { list-style: none; padding-left: 4px; }
    .note-link { color: #5267b8; font-weight: 500; text-decoration: underline; }
    @media print { body { background: #fff; padding: 0; } main { border: none; padding: 0; max-width: 100%; } }
  </style>
</head>
<body>
  <main>
    <h1 class="doc-title">${title}</h1>
    ${body}
  </main>
</body>
</html>`;
}

function parseInlineMarkdown(text: string): TiptapNode[] {
  if (!text) return [];
  const nodes: TiptapNode[] = [];
  // Simple tokenizer for inline math, links, bold, italic, code
  const pattern = /(\$[^$\n]+\$|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\)|\[\[[^\]]+\]\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$') && token.endsWith('$')) {
      nodes.push({ type: 'mathInline', attrs: { latex: token.slice(1, -1) } });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'code' }] });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({ type: 'text', text: token.slice(2, -2), marks: [{ type: 'bold' }] });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'italic' }] });
    } else if (token.startsWith('[[') && token.endsWith(']]')) {
      nodes.push({ type: 'text', text: token.slice(2, -2) });
    } else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (m) {
        nodes.push({ type: 'text', text: m[1], marks: [{ type: 'link', attrs: { href: m[2] } }] });
      } else {
        nodes.push({ type: 'text', text: token });
      }
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    nodes.push({ type: 'text', text: text.slice(lastIndex) });
  }
  return nodes;
}

export function markdownToTiptapJson(markdown: string): { title: string; contentJson: TiptapNode; contentText: string } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let title = 'インポートしたノート';
  let startIdx = 0;

  // Use first H1 as title if present
  if (lines[0]?.startsWith('# ')) {
    title = lines[0].slice(2).trim() || title;
    startIdx = 1;
  }

  const content: TiptapNode[] = [];
  let i = startIdx;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      content.push({
        type: 'codeBlock',
        attrs: { language: lang || 'plaintext' },
        content: codeLines.length ? [{ type: 'text', text: codeLines.join('\n') }] : [],
      });
      continue;
    }

    // Display math block
    if (line.trim() === '$$') {
      const mathLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '$$') {
        mathLines.push(lines[i]);
        i++;
      }
      i++;
      content.push({
        type: 'mathBlock',
        attrs: { latex: mathLines.join('\n').trim() },
      });
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      content.push({
        type: 'heading',
        attrs: { level: headingMatch[1].length, id: `h-${content.length}` },
        content: parseInlineMarkdown(headingMatch[2].trim()),
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      content.push({ type: 'horizontalRule' });
      i++;
      continue;
    }

    // Task list
    if (/^\s*-\s+\[[ xX]\]\s+/.test(line)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^\s*-\s+\[[ xX]\]\s+/.test(lines[i])) {
        const m = /^\s*-\s+\[([ xX])\]\s+(.*)$/.exec(lines[i])!;
        items.push({
          type: 'taskItem',
          attrs: { checked: m[1].toLowerCase() === 'x' },
          content: [{ type: 'paragraph', content: parseInlineMarkdown(m[2]) }],
        });
        i++;
      }
      content.push({ type: 'taskList', content: items });
      continue;
    }

    // Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*[-*]\s+/, '');
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(text) }],
        });
        i++;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*\d+\.\s+/, '');
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(text) }],
        });
        i++;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      content.push({
        type: 'blockquote',
        content: [{ type: 'paragraph', content: parseInlineMarkdown(quoteLines.join(' ')) }],
      });
      continue;
    }

    // Table
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const rowLine = lines[i].trim();
        if (!/^\|[\s\-:|]+\|$/.test(rowLine)) {
          const cells = rowLine
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim());
          rows.push(cells);
        }
        i++;
      }
      if (rows.length > 0) {
        content.push({
          type: 'table',
          content: rows.map((r, rIdx) => ({
            type: 'tableRow',
            content: r.map((cell) => ({
              type: rIdx === 0 ? 'tableHeader' : 'tableCell',
              content: [{ type: 'paragraph', content: parseInlineMarkdown(cell) }],
            })),
          })),
        });
      }
      continue;
    }

    // Paragraph
    content.push({
      type: 'paragraph',
      content: parseInlineMarkdown(line),
    });
    i++;
  }

  const contentJson: TiptapNode = {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph' }],
  };

  return {
    title,
    contentJson,
    contentText: extractPlainText(contentJson),
  };
}

export function htmlToTiptapJson(html: string): { title: string; contentJson: TiptapNode; contentText: string } {
  if (typeof DOMParser === 'undefined') {
    const stripped = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const doc: TiptapNode = {
      type: 'doc',
      content: stripped ? [{ type: 'paragraph', content: [{ type: 'text', text: stripped }] }] : [{ type: 'paragraph' }],
    };
    return { title: 'インポートしたHTMLノート', contentJson: doc, contentText: stripped };
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const titleEl = parsed.querySelector('h1.doc-title') || parsed.querySelector('title') || parsed.querySelector('h1');
  const title = titleEl?.textContent?.trim() || 'インポートしたHTMLノート';
  const root = parsed.querySelector('main') || parsed.body;

  const blocks: TiptapNode[] = [];
  for (const el of Array.from(root.children)) {
    const tag = el.tagName.toLowerCase();
    if (el.classList.contains('doc-title')) continue;
    const text = el.textContent?.trim() || '';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level = Number(tag[1]);
      blocks.push({
        type: 'heading',
        attrs: { level, id: `h-${blocks.length}` },
        content: text ? [{ type: 'text', text }] : [],
      });
    } else if (tag === 'pre') {
      blocks.push({
        type: 'codeBlock',
        attrs: { language: 'plaintext' },
        content: el.textContent ? [{ type: 'text', text: el.textContent }] : [],
      });
    } else if (tag === 'blockquote') {
      blocks.push({
        type: 'blockquote',
        content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
      });
    } else if (tag === 'hr') {
      blocks.push({ type: 'horizontalRule' });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.querySelectorAll(':scope > li')).map((li) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: li.textContent ? [{ type: 'text', text: li.textContent.trim() }] : [] }],
      }));
      blocks.push({ type: tag === 'ul' ? 'bulletList' : 'orderedList', content: items });
    } else if (text) {
      blocks.push({ type: 'paragraph', content: [{ type: 'text', text }] });
    }
  }

  const contentJson: TiptapNode = {
    type: 'doc',
    content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
  };
  return {
    title,
    contentJson,
    contentText: extractPlainText(contentJson),
  };
}
