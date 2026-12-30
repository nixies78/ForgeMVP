/**
 * detail-fit.js - the questions a whole pack of kinds shares, held to the kind this game is (2026-12-29, from the 20 test games). A sneaky heist
 * sits with the shooters, so it was given "arenas that lock until every wave is beaten"; prop hunt sits with the murder games and got "finding a
 * body or pressing a button"; a haunted hotel was "a city: zones, roads and services".
 *
 * FITS says, for a kind, which answers to a shared question can be true of it, the usual one first. An empty list: the question is not about
 * this kind at all, so it is not shown. A kind or a question not here is as it was. What the creator picked or said always stands.
 */
const NONE = [];
const FITS = {
  match3: { 'board-puzzle.board': ['match'] },
  'falling-block': { 'board-puzzle.board': ['lines'], 'board-puzzle.limit': ['speed'] },
  'word-game': { 'board-puzzle.board': ['guess'], 'board-puzzle.limit': ['guesses', 'clock'] },
  'logic-puzzle': { 'board-puzzle.board': NONE, 'board-puzzle.limit': NONE },
  merge: { 'board-puzzle.board': ['free', 'match'], 'board-puzzle.limit': NONE },
  casino: { 'board-puzzle.board': NONE, 'board-puzzle.limit': NONE, 'feel.board-puzzle.pace': NONE },
  'physics-puzzle': { 'puzzle-adventure.tool': ['physics'] },
  detective: { 'puzzle-adventure.tool': ['knowledge', 'rules'] },
  'cozy-decorate': { 'puzzle-adventure.tool': NONE, 'puzzle-adventure.hints': NONE },
  'endless-runner': { 'platformer.moves': NONE },
  'hyper-casual': { 'platformer.moves': NONE, 'platformer.collect': NONE },
  'maze-arcade': { 'platformer.moves': NONE, 'feel.platformer.forgiving': NONE },
  'paddle-pinball': { 'platformer.moves': NONE, 'platformer.collect': NONE, 'feel.platformer.forgiving': NONE },
  'monster-hunting': { 'action-rpg.world': ['hunts', 'quests'] },
  'beat-em-up': { 'action-rpg.world': NONE },
  'character-action': { 'action-rpg.world': NONE },
  'household-sim': { 'life-sim.work': ['lives', 'decorate'] },
  'raising-sim': { 'life-sim.work': ['lives'] },
  'job-sim': { 'life-sim.work': NONE, 'life-sim.clock': NONE },
  'pet-sim': { 'life-sim.work': NONE },
  fishing: { 'life-sim.work': NONE },
  management: { 'management.what': NONE },
  'cooking-rush': { 'management.what': NONE },
  'idle-clicker': { 'management.what': NONE },
  'city-builder': { 'management.what': ['city'] },
  'colony-sim': { 'management.what': ['colony'] },
  'sports-manager': { 'management.what': ['club'] },
  'grand-strategy': { 'management.what': ['realm'] },
  automation: { 'build-sandbox.builds': ['factory'] },
  'physics-sandbox': { 'build-sandbox.builds': ['machines', 'anything'] },
  'ugc-tycoon': { 'build-sandbox.builds': NONE },
  'prop-hunt': { 'social-deduction.meet': NONE, 'feel.social-deduction.talk': NONE },
  stealth: { 'horror-stealth.who': ['guards'], 'feel.horror-stealth.fear': NONE },
  'horror-stealth': { 'horror-stealth.who': ['ghost', 'player', 'guards'] },
  'horror-escape': { 'horror-stealth.who': ['ghost', 'player'] },
  'asym-horror': { 'horror-stealth.who': ['player'] },
  'coop-horror': { 'horror-stealth.who': ['ghost'] },
  'target-sports': { 'sports.body': NONE },
  sports: { 'sports.body': ['athletes', 'cars'] },
  'arcade-sports': { 'sports.body': ['athletes', 'cars'] },
  'kart-racing': { 'racing.items': ['yes'] },
  'vehicle-sim': { 'racing.items': NONE, 'feel.racing.catchup': NONE },
  'skate-extreme': { 'racing.items': NONE, 'feel.racing.catchup': NONE },
  party: { 'party.rounds': NONE },
  'party-trivia': { 'party.rounds': NONE },
  'io-arena': { 'party.rounds': NONE },
  'coop-chaos': { 'party.rounds': ['teamwork'] },
  'elimination-show': { 'party.rounds': ['elimination'] },
  rts: { 'rts-moba.kind': ['army'] },
  moba: { 'rts-moba.kind': ['hero'] },
  'auto-battler': { 'rts-moba.kind': NONE },
  'mobile-4x': { 'rts-moba.kind': ['village'] },
  'tactics-rpg': { 'turn-strategy.scale': ['squad'] },
  'hero-collector': { 'turn-strategy.scale': ['squad'] },
  'four-x': { 'turn-strategy.scale': ['empire'] },
  'board-games': { 'turn-strategy.scale': NONE },
  'visual-novel': { 'story-rpg.fights': ['none'], 'story-rpg.collect': NONE, 'feel.story-rpg.checks': NONE },
  'story-adventure': { 'story-rpg.fights': ['none'], 'story-rpg.collect': NONE, 'feel.story-rpg.checks': NONE },
  jrpg: { 'story-rpg.fights': ['menu', 'tactics'] },
  'monster-collector': { 'story-rpg.fights': ['menu', 'tactics'], 'story-rpg.collect': ['yes'] },
  heist: { 'solo-shooter.fights': NONE, 'solo-shooter.secrets': NONE },
  'arcade-shooter': { 'solo-shooter.fights': NONE, 'solo-shooter.secrets': NONE },
  'coop-shooter': { 'solo-shooter.secrets': NONE },
  'arena-ffa': { 'team-shooter.between': NONE },
  'vehicle-combat': { 'team-shooter.between': NONE },
  'platform-fighter': { 'fighting.inputs': ['simple'] },
  'extraction-shooter': { 'battle-royale.build': NONE },
  mmorpg: { 'shared-world.kind': ['mmo'] },
  'location-ar': { 'shared-world.kind': ['real'] },
  'space-sim': { 'shared-world.kind': NONE },
  'grind-simulator': { 'shared-world.kind': NONE },
  'shared-world': { 'shared-world.kind': NONE },
  'roleplay-town': { 'shared-world.kind': NONE }
};

/** Where one kind can go either way, their own words say which: "grow veg, keep bees" is not decorating. */
const BODY = { 'sports.body': { cars: /\b(cars?|trucks?|vehicles?|karts?|rocket league)\b/i } };
const WORDS = {
  sports: BODY,
  'arcade-sports': BODY,
  'life-sim': { 'life-sim.work': { farm: /\b(farm\w*|grow(ing|s)? (veg\w*|crops?|food|fruit|flowers|plants)|veg(gies|etables?)?|crops?|plant(s|ing)?|harvest\w*|garden\w*|allotments?|orchards?)\b/i, decorate: /\b(decorat\w*|furnish\w*|furniture|interiors?)\b/i } }
};

/**
 * { set: { key: answer }, hide: [key] } for a game of this kind. `answers` are the ones there now, `firm(key)` says which are the creator's own,
 * `text` is what they wrote.
 */
export function detailFit(kind, answers, firm, text = '') {
  const set = {};
  const hide = [];
  for (const [key, ids] of Object.entries(FITS[kind] || {})) {
    if (firm(key)) continue;
    if (!ids.length) hide.push(key);
    else if (!ids.includes([].concat(answers[key])[0])) set[key] = ids[0];
  }
  for (const [key, by] of Object.entries(WORDS[kind] || {})) {
    if (firm(key)) continue;
    const said = Object.keys(by).find((id) => by[id].test(text));
    if (said && [].concat(answers[key])[0] !== said) set[key] = said;
  }
  return { set, hide };
}
/** Every kind and question named above, for the test. */
export const FIT_TABLE = FITS;
