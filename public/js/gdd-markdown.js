/**
 * gdd-markdown.js - the pro design document as Markdown text (a plain download that opens anywhere, and pastes into a wiki).
 * Reads the model from gdd-pro.js and nothing else. Pure.
 */

const cell = (v) => String(v == null ? '' : v).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

function blockMd(b) {
  const t = b.title ? `### ${b.title}\n\n` : '';
  switch (b.type) {
    case 'para': return `${t}${b.text}${b.aiDraft ? '\n\n_AI draft: check it before relying on it._' : ''}\n`;
    case 'facts': return `${t}${(b.items || []).map((f) => `- **${f.label}:** ${f.value || 'Not chosen'}`).join('\n')}\n`;
    case 'titled': return `${t}${(b.items || []).map((i) => `- **${i.title}.** ${i.line}`).join('\n')}\n`;
    case 'cards': return `${t}${(b.items || []).map((i) => `- **${i.title}.** ${i.line}`).join('\n')}\n`;
    case 'list': return `${t}${(b.items || []).map((i, n) => `${b.ordered ? `${n + 1}.` : '-'} ${typeof i === 'string' ? i : `${i.title || ''} ${i.line || ''}`}`).join('\n')}\n`;
    case 'table': return `${t}| ${(b.head || []).map(cell).join(' | ')} |\n| ${(b.head || []).map(() => '---').join(' | ')} |\n${(b.rows || []).map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n')}\n`;
    case 'swatches': return `### Palette\n\n${(b.items || []).map((s) => `- **${s.name}** ${s.hex}: ${s.use}`).join('\n')}\n`;
    case 'fonts': return `### Type\n\n${(b.items || []).map((f) => `- **${f.family}** (${f.voice}): ${f.why} ${f.rule}`).join('\n')}\n`;
    case 'loop': return `${t || '### The core loop\n\n'}${[b.entry, ...(b.steps || [])].filter(Boolean).join(' -> ')} -> (again)\n\n${(b.outcomes || []).map((o) => `- **${o.label}:** ${o.detail}`).join('\n')}\n`;
    case 'timeline': return `${t}| Phase | When | What |\n| --- | --- | --- |\n${(b.items || []).map((p) => `| ${cell(p.label)} | ${cell(p.when)} | ${cell(p.detail)} |`).join('\n')}\n`;
    case 'classes': return `${t}${(b.classes || []).map((c) => `- \`${c.name}\` (${c.pattern}), ${c.count}: ${c.note}`).join('\n')}\n`;
    case 'pictures': return `${t}${(b.items || []).map((x) => `- **${x.label}**${x.line ? `: ${x.line}` : ''}`).join('\n')}\n${b.note ? `\n_${b.note}_\n` : ''}`;
    case 'callout': return `> ${b.text}\n`;
    case 'mockups': return `${t}${(b.screens || []).map((s) => `#### ${s.title}\n\n_${s.caption}_\n\n${(s.callouts || []).map((c) => `${c.n}. **${c.label}** (${c.widget}): ${c.note}`).join('\n')}\n`).join('\n')}${b.hasKit ? '' : '\n_Pictures are in the PDF and on screen._\n'}`;
    case 'meter': return `${t}${b.data && b.data.line ? b.data.line : (b.data && b.data.items ? b.data.items.map((s) => `- ${s.title}: ${s.pct}%`).join('\n') : '')}\n`;
    default: return '';
  }
}

export function proMarkdown(doc) {
  const { cover, meta } = doc;
  const out = [`# ${cover.name}`, `## ${cover.title}`, `_${cover.tagline}_`, '', `${cover.eyebrow} · ${meta.date}`, '', `${doc.completeness.line}`, ''];
  doc.sections.forEach((s) => {
    out.push(`## ${s.number}. ${s.title}`, '', s.lead ? `_${s.lead}_` : '', '');
    s.blocks.forEach((b) => out.push(blockMd(b)));
  });
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}
