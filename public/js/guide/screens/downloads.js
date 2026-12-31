/**
 * Screen - Downloads (2026-12-08): what the creator can take away once the design document is done.
 *
 * A simple page for now: the design document as a PDF and as text, the one-page brief, the design record (the answers, as a
 * file the guide can read back), a share link and a saved copy. The "how do you want to build it" step comes later.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, panel } from '../render/ui.js';

/** Name and control box, then the download button: the person's name goes into the reporting key, so runs show under it. */
function kitButton(actions) {
  const get = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const name = h('input', { type: 'text', placeholder: 'Your first name', value: get('forge.kit.person'), maxlength: '40', 'aria-label': 'Your first name', on: { input: (e) => set('forge.kit.person', e.target.value) } });
  const control = h('input', { type: 'checkbox', 'aria-label': 'This is a control run', on: { change: (e) => set('forge.kit.group', e.target.checked ? 'control' : 'test') } });
  if (get('forge.kit.group') === 'control') control.checked = true;
  return h('div', { class: 'kit-dl' }, name, h('label', { class: 'g-meta-line' }, control, ' Control run'), button({ iconName: 'document', label: 'Download build kit', variant: 'secondary', onClick: () => actions.downloadBuildKit() }));
}

export function renderDownloads(ctx) {
  const { state, actions } = ctx;
  const d = state.design;
  const name = state.gameName && state.gameName.trim() ? state.gameName.trim() : 'Your game';
  const row = (title, text, btn) => h('li', { class: 'gdd-dl-row' }, h('div', {}, h('strong', {}, title), h('p', { class: 'g-meta-line' }, text)), btn);
  return frag(
    eyebrow('Downloads'),
    pageTitle(`${name}: downloads`),
    lead('Take what you need.'),
    (state.docChat || {}).busy ? h('p', { class: 'gdd-note', id: 'gdd-dl-wait', role: 'status' }, 'The change you asked for is still being made. Wait for this line to go away before you download, or the file will have the old text.') : null,
    panel({
      eyebrowText: 'Your files',
      className: 'g-signoff-panel',
      children: [
        h('ul', { class: 'gdd-dl' },
          row('Game design document (PDF)', 'The full A4 document: cover, executive summary, mechanics, art, levels, business model, team and timeline, technical breakdown.', button({ iconName: 'document', label: 'Download PDF', variant: 'primary', onClick: () => actions.downloadPdf('pro') })),
          row('One-page brief (PDF)', 'The game on a single page, for sharing quickly.', button({ iconName: 'document', label: 'Download brief', variant: 'secondary', onClick: () => actions.downloadPdf('brief') })),
          row('Design document (text)', 'The same document as Markdown text, to paste into a wiki or a note.', button({ iconName: 'document', label: 'Download text', variant: 'secondary', onClick: () => actions.downloadMarkdown() })),
          row('Design record (data file)', 'Every answer in one small file, so the design can be rebuilt or handed to a build tool.', button({ iconName: 'save', label: 'Download data', variant: 'secondary', onClick: () => actions.downloadRecord() })),
          row('Build kit for your AI agent (3 small files)', 'AGENTS.md (the instructions), CLAUDE.md and mcp.json (the reporting connection). Put all three in your UEFN project folder and rename mcp.json to .mcp.json; open the folder in Claude Code and approve the Forge reporter once. Nothing to install. The agent then reports each stage, problem and asset need to Forge, under your name.', kitButton(actions)),
          row('Share link', 'A link that opens this game type with your answers.', button({ label: 'Copy link', variant: 'quiet', onClick: () => actions.copyShareLink() })),
          row('Save in this browser', 'Keep it to carry on later.', button({ iconName: 'save', label: state.gameId ? 'Save changes' : 'Save to this browser', variant: 'quiet', onClick: () => actions.saveGame(state.gameName) }))
        )
      ]
    }),
    panel({
      eyebrowText: 'Next',
      className: 'g-signoff-panel',
      children: [
        h('p', { class: 'g-meta-line' }, 'Choosing how to build it comes next. For now you can go back and change the document.'),
        buttonRow([
          button({ label: 'Back to the document', variant: 'secondary', onClick: () => actions.goToScreen('signoff') }),
          button({ label: 'Start building in UEFN', variant: 'quiet', iconName: 'arrow', onClick: () => actions.startBuilding() })
        ])
      ]
    })
  );
}
