// Lists every picture the gameplay question route needs and says which already exist (reused) and which to generate.
// Writes .local/route-icons/manifest.json. Run: node tools/route-icons-manifest.mjs
import fs from 'node:fs';
import path from 'node:path';
import D from '../public/js/route/route-data.js';

const root = path.resolve(import.meta.dirname, '..');
const media = path.join(root, 'public/concepts/_media/choice-icons');
const typeMedia = path.join(root, 'public/concepts/_media/gametype-icons/types');
const logic = JSON.parse(fs.readFileSync(path.join(root, 'public/data/uefn_device_logic.json'), 'utf8')).game_types;
const exists = (p) => fs.existsSync(p + '.webp') || fs.existsSync(p);
const items = [];
const add = (file, group, id, label, line, like) => items.push({ file, group, id, label, line: line || '', like: like || '' });

for (const v of D.VERBS) add(`route/v-${v.id}`, 'what players mostly do', v.id, v.label, v.line, v.like);
for (const b of D.BANDS.filter((x) => !x.hidden)) add(`route/b-${b.id}`, 'how many players at once', b.id, b.label, b.sub);
/* The age question is a rating slider now (2026-12-10): it has no pictures of its own. */
for (const k of D.TICKS) add(`route/k-${k.id}`, 'what else is in the game', k.id, k.label, k.line);
for (const s of D.STRUCTURES) add(`route/s-${s.id}`, 'how it is structured', s.id, s.label, s.line);
for (const p of D.PROGRESS) add(`route/p-${p.id}`, 'how players progress', p.id, p.label, p.line, p.like);
for (const m of D.MODES) add(`route/m-${m.id}`, 'how players play together', m.id, m.label, m.line);
for (const [id, label] of D.PHASES) add(`route/h-${id}`, 'how a big match plays out', id, label);
for (const [id, label] of D.VISITS) add(`route/d-${id}`, 'how long a play session is', id, label);
for (const [id, label] of D.ROUNDLENS) add(`route/r-${id}`, 'how long a match or mission is', id, label);
for (const s of D.SCARE) add(`route/x-${s.id}`, 'how scary the threat is', s.id, s.label, s.line);
for (const s of D.VIOLENCE) add(`route/y-${s.id}`, 'how violent the fighting is', s.id, s.label, s.line);
for (const f of [['none', 'No flashing or strobing lights'], ['warned', 'Some flicker or flashes, with a warning screen at the start']]) add(`route/f-${f[0]}`, 'flashing lights', f[0], f[1]);
// follow-up answers that share a game type with another answer of the same question need their own picture
const seen = new Set();
for (const verb of Object.keys(D.TYPES)) for (const t of D.TYPES[verb]) {
  if (!t.variants) continue;
  const used = new Set();
  for (const v of t.variants) {
    const key = v.maps[0];
    if (used.has(key) || v.maps.length > 1) add(`route/z-${v.id}`, `answer to "${t.ask}"`, v.id, v.label, '');
    used.add(key);
  }
}

// the Rules screen's own questions (earning, rounds, how it is won) and the extra answers added to the thin questions
const EARN = [['buycredits', 'Credits each round to spend in the buy phase'], ['upgrades', 'Currency to spend on upgrades that make them stronger'], ['gear', 'Currency to buy items and gear'], ['areas', 'New items or areas to unlock'], ['cosmetic', 'Cosmetics to show off, nothing that changes how it plays'], ['score', 'Points only: playing is the reward'], ['rank', 'A rank or title that shows how good they are'], ['collect', 'Things to find and keep (collectibles)'], ['fun', 'Nothing, it is just for fun']];
for (const [id, label] of EARN) add(`route/e-${id}`, 'what players earn or get for playing', id, label);
for (const [id, label] of [['one', 'One round decides the game'], ['fixed', 'A set number of rounds, then compare'], ['target', 'Rounds go on until someone reaches a target']]) add(`route/o-${id}`, 'how many rounds make a game', id, label);
const WIN = [['hunterwin', 'The hunter wins by catching everyone; the others win by lasting until time runs out'], ['last', 'Last player or team standing'], ['firstscore', 'First to reach a score'], ['timed', 'Highest score when time runs out'], ['together', 'The team wins together by finishing the goal'], ['beatclock', 'The team wins by finishing before time runs out'], ['survive', 'Win by surviving until time ends or the last wave'], ['finish', 'Reach the finish first'], ['complete', 'Complete the last mission'], ['story', 'Reach the end of the story'], ['best', 'Beat your own best score or time'], ['endless', 'Never ends: keep going and keep growing'], ['nowin', 'There is no winning: it is just for fun'], ['acrossrounds', 'Most points across all rounds'], ['mostwins', 'Most rounds won'], ['firstto', 'First to a number of round wins']];
for (const [id, label] of WIN) add(`route/w-${id}`, 'how a player or team wins', id, label);
const EXTRA = [['loadout', 'class', 'Pick a class or hero with its own gear'], ['loadout', 'buy', 'Buy weapons and gear in a buy phase each round'], ['respawns', 'limited', 'A few lives, then out'], ['respawns', 'wave', 'Respawn in waves at set times'], ['zone', 'moving', 'A zone that moves around the map'], ['reboot', 'limited', 'Yes, but only a limited number of times'], ['seeker_weapon', 'touch', 'No weapon: a touch is enough'], ['shop', 'npc', 'A shop character players walk up and talk to'], ['vehicle_type', 'both', 'Both, on foot and in vehicles'], ['format', 'checkpoints', 'Checkpoints in any order']];
for (const [q, v, label] of EXTRA) add(`answers/a-${q}-${v}`, `extra answer to question "${q}"`, `${q}-${v}`, label);
const present = (it) => exists(path.join(media, it.file));
const out = items.map((it) => ({ ...it, exists: present(it) }));
// .local/ is git-ignored, so the folder is not there on a fresh checkout: make it before writing into it
const dir = path.join(root, '.local/route-icons');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(out, null, 1));
console.log('route pictures:', out.length, 'to generate:', out.filter((x) => !x.exists).length);
