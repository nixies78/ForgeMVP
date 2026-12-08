/**
 * Screen 1 — Home.
 *
 * Three design-mode panels, then the saved-games list, exactly as v1 ordered it. The guided mode is
 * the real flow; the other two are visible but honest about being unbuilt, because the brief's rule
 * is that a visible dead end is worse than no panel and the product decision was to keep all three
 * on display while they are worked out.
 */

import { h, frag, plural } from '../dom.js';
import { DESIGN_MODES, UI } from '../content.js';
import { button, buttonRow, choice, eyebrow, pageTitle, paragraph, lead, badgeChip, panel } from '../render/ui.js';
import { mountHomeHeroes } from '../render/home-heroes.js';

/* What each way in looks like: the guided question set, the wheel, and the conversation. The three files sit in
 * public/assets, which is where the page serves assets from - the repository's root assets/ folder is not
 * reachable over HTTP, so the copies there would render as broken images. They are local-only by the owner's
 * decision and deliberately not committed, so a fresh clone shows this screen without its three pictures.
 *
 * Since 1.2.3 these three photographs are the FALLBACK rather than the design. Each card's band carries a
 * miniature of what the mode does - a questionnaire, the reels, the conversation - and the photograph is the
 * layer behind it, set as the band's own background. A card whose miniature is never built (no script, an
 * error, an older browser) therefore still shows its picture exactly as it did before, which is why the entry
 * stays even though nothing renders the file directly any more. */
const MODE_ART = {
  guided: 'assets/guided_process.webp',
  randomise: 'assets/wheel_of_fortune.webp',
  ai_chat: 'assets/ai_chat.webp'
};

/**
 * The three ways in, with their miniatures.
 *
 * The miniature is built and wired here, on the card, rather than being handed to `choice()` as a node: the
 * band the choice renders has to be the miniature's own box, and the choice has no way to put a node inside the
 * band it makes. So the cards are rendered first, then walked in the order the modes appear, and each one is
 * handed back with the photograph its fallback layer needs.
 */
function designModes(ctx) {
  const { actions } = ctx;
  const cards = [];

  const grid = h(
    'div',
    { class: 'g-choices g-choices-3', role: 'list' },
    ...DESIGN_MODES.map((mode) =>
      h(
        'div',
        { role: 'listitem' },
        choice({
          label: mode.label,
          description: mode.description,
          art: MODE_ART[mode.id] ? { src: MODE_ART[mode.id] } : null,
          badges:
            mode.status === 'live'
              ? [badgeChip({ text: 'Ready', tone: 'accent' })]
              : [badgeChip({ text: 'Not built yet', tone: 'neutral', title: 'This design mode is a placeholder for now' })],
          meta: mode.action,
          /* The randomiser and the chat are pages of their own (randomise.html, design-chat.html); each
           * hands its result back to the guide's later screens with a link to #/next. */
          onSelect: () =>
            mode.status !== 'live'
              ? actions.go({ screen: 'placeholder', mode: mode.id })
              : mode.href
                ? window.location.assign(mode.href)
                : actions.go({ screen: 'route', step: 'verb' })
        })
      )
    )
  );

  [...grid.children].forEach((listitem, i) => {
    const card = listitem.firstElementChild;
    const mode = DESIGN_MODES[i];
    if (card && mode) cards.push({ card, kind: mode.id, fallbackSrc: MODE_ART[mode.id] });
  });

  mountHomeHeroes(cards);

  return grid;
}

export function renderHome(ctx) {
  const { data, state, store, actions } = ctx;
  const saved = store.list();

  return frag(
    eyebrow('Design a Fortnite island, then build it'),
    pageTitle('Ready to make a game?'),
    /* 1.2.0 replaced the three-clause explanation with the line that matches the screen: the choices are
     * above it, and the saved games are below it. */
    lead("Pick how you'd like to design it — or scroll down to pick up where you left off."),

    designModes(ctx),

    h('p', { class: 'g-meta-line' }, `${data.liveCount} researched game types · ${data.draftCount} drafts · ${data.customCount} category basics · ${Object.keys(data.deviceLibrary).length} devices`),

    savedGames(ctx, saved),

    h(
      'details',
      { class: 'g-details' },
      h('summary', { class: 'g-details-summary' }, 'How this works'),
      h(
        'ol',
        { class: 'g-howit' },
        ...data.howItWorks.map((line) => h('li', {}, line.replace(/^Step \d+:\s*/, '')))
      ),
      h(
        'p',
        { class: 'g-muted g-small' },
        'Device names and Details-panel settings were researched against Epic\'s official UEFN documentation. ' +
          'This tool is guidance: it produces a plan you follow in the editor, not files or code.'
      ),
      /* The disclaimer used to sit in the page footer. The architecture spec (v2) gives the footer one
       * job - the system status and the admin link - so the note moved here, to the end of the home
       * screen, rather than being dropped. */
      h(
        'p',
        { class: 'g-muted g-small' },
        'Forge is an independent guide to building Fortnite islands in UEFN, and is not affiliated with ' +
          'Epic Games. Fortnite, Unreal Engine and UEFN are trademarks of Epic Games, Inc.'
      )
    )
  );
}

function savedGames(ctx, saved) {
  const { store, actions, data } = ctx;

  return panel({
    eyebrowText: UI.savedGamesTitle,
    title: saved.length ? plural(saved.length, 'saved game') : null,
    className: 'g-panel-saved',
    children: [
      saved.length
        ? h(
            'ul',
            { class: 'g-savedlist' },
            ...saved.map((game) => savedRow(ctx, game))
          )
        : h('p', { class: 'g-muted' }, UI.noSavedGames)
    ]
  });
}

function savedRow(ctx, game) {
  const { data, actions } = ctx;
  const type = data.gameTypes[game.gameTypeKey];
  const label = type ? type.label : 'Unknown game type';
  const category = data.gameCategories.find((c) => c.id === (type ? type.category : game.categoryKey));
  const when = formatDate(game.savedAt);
  const isDraft = Boolean(type && type.status === 'draft');

  return h(
    'li',
    { class: 'g-saveditem' },
    h(
      'div',
      { class: 'g-savedmain' },
      h('h4', { class: 'g-savedname' }, game.name),
      h(
        'p',
        { class: 'g-savedmeta' },
        category ? `${category.label} › ` : '',
        label,
        when ? ` · saved ${when}` : '',
        isDraft ? ' · draft game type' : ''
      ),
      game.migratedFrom
        ? h('p', { class: 'g-muted g-small' }, `Imported from an older version (${game.migratedFrom.replace('genre:', 'genre ')}) and mapped to this game type.`)
        : null
    ),
    /* Open and Rename sit together in one group; Delete is its sibling. The row is left-aligned by default, and
       guide.css flicks it to space-between only at the narrow width where Delete turns into a lone bin, so a stray
       tap never lands on the destructive action. */
    buttonRow(
      [
        h(
          'div',
          { class: 'g-btnrow-inner' },
          button({
            label: 'Open',
            variant: 'primary',
            href: '#',
            onClick: (event) => {
              event.preventDefault();
              actions.loadSaved(game.id);
            }
          }),
          button({
            label: UI.rename,
            variant: 'quiet',
            iconName: 'pencil',
            title: UI.rename,
            onClick: () => {
              const next = window.prompt(`${UI.savePrompt}`, game.name);
              if (next === null) return;
              actions.renameSaved(game.id, next);
            }
          })
        ),
        button({
          label: UI.remove,
          variant: 'alert',
          iconName: 'bin',
          title: UI.remove,
          onClick: () => {
            if (!window.confirm(`Delete "${game.name}"? This cannot be undone.`)) return;
            actions.removeSaved(game.id);
          }
        })
      ]
    )
  );
}

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
