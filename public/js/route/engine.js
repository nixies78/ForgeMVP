// Ported from ForgeRouteLab (2026-12-07): the route's pure logic (bands, ages, setups, ticks, structure, progress, rules questions, summary).
import D from './route-data.js';
import { ratingOf, ratingId, ratingLabel, CATEGORIES } from '../age-rating.js';
const RouteEngine = (function () {
// Route engine: pure functions on an answers object `a`. Works in the browser and in node (for the test).
  let FORGE = {};
  function setForge(f) { FORGE = f; }

  const MODE_OVERRIDE = {
    f_ffa: ['ffa', 'teams'], f_team: ['teams'], f_obj: ['teams'], f_br: ['ffa', 'teams'], f_zw: ['ffa', 'teams'],
    f_box: ['teams', 'ffa'], f_hero: ['teams', 'ffa'], f_melee: ['ffa', 'teams'], f_pve: ['solo', 'coop'], f_coopshoot: ['coop'],
    f_boss: ['solo', 'coop'], e_campaign: ['coop'], f_gaunt: ['solo', 'coop'], s_hunter: ['one'], s_zombie: ['one', 'ffa'], s_tag: ['one', 'ffa'],
    s_infect: ['one', 'ffa'], q_tag: ['one', 'ffa'], q_hide: ['teams', 'one'], m_team: ['ffa', 'teams'], p_deduct: ['ffa'], q_deduct: ['ffa'],
    m_circuit: ['ffa', 'teams', 'solo'], m_trial: ['solo', 'ffa']
  };
  const SHORT = { combat: 'Combat', bosses: 'Bosses', puzzles: 'Puzzles', story: 'Story', economy: 'Upgrades', loot: 'Loot', building: 'Building', stealth: 'Stealth', jumps: 'Jumps', vehicles: 'Vehicles', collect: 'Collecting', threat: 'Threat', saving: 'Saving' };

  const byId = (list, id) => list.find(x => x.id === id);
  const verbObj = a => byId(D.VERBS, a.verb);
  const typeObj = a => (a.verb && a.type ? D.TYPES[a.verb].find(t => t.id === a.type) || null : null);
  const effMaps = a => { const t = typeObj(a); if (!t) return []; const v = t.variants && a.q && a.q.arrange ? t.variants.find(x => x.id === a.q.arrange) : null; return v ? v.maps : t.maps; };
  const forgeTypes = a => effMaps(a).map(id => FORGE[id]).filter(Boolean);
  const pitchOn = () => !!(D.FEATURES && D.FEATURES.pitch);
  // ----- player band -----
  const bandObj = a => byId(D.BANDS, a.band);
  const typeBandOk = (t, band) => !band || band === 'any' || t.basics || t.bands.includes(byId(D.BANDS, band).code);
  // The band that really applies: if the picked setup does not fit the chosen band (creator chose "show everything"), treat the band as open.
  function effBand(a) { const t = typeObj(a); if (!a.band) return 'any'; if (t && !typeBandOk(t, a.band)) return 'any'; return a.band; }
  const bandText = a => { const b = byId(D.BANDS, effBand(a)); return b.id === 'any' ? sizeLabel(a.size) : b.text; };
  function fitting(a, verb) { return (D.TYPES[verb || a.verb] || []).filter(t => !t.basics && typeBandOk(t, a.band)); }
  function countFor(verb, band) { return D.TYPES[verb].filter(t => !t.basics && typeBandOk(t, band)).length; }
  function typeOptions(a) { const all = D.TYPES[a.verb] || []; const fit = all.filter(t => typeBandOk(t, a.band)); return (a.showAll || fit.length === 0) ? all : fit; }
  // exactly one setup fits the chosen activity and player count: pick it for the creator
  function autoOption(a) { if (!a.verb || !a.band || a.band === 'any' || a.showAll) return null; const fit = fitting(a); return fit.length === 1 ? fit[0] : null; }
  const isAuto = a => { const o = autoOption(a); return !!o && a.type === o.id; };
  const tickList = a => (D.TICKS_BY_VERB[a.verb] || []).filter(id => !(D.BAND_TICK_HIDE[effBand(a)] || []).includes(id)).map(id => byId(D.TICKS, id));
  const ticks = a => tickList(a).map(t => t.id).filter(k => a.also && a.also[k]);
  const structureOptions = a => D.STRUCTURES.filter(s => !(D.BAND_STRUCT_HIDE[effBand(a)] || []).includes(s.id));
  const progressOptions = a => D.PROGRESS.filter(p => !(D.BAND_PROGRESS_HIDE[effBand(a)] || []).includes(p.id));
  const allowedModes = a => {
    const t = typeObj(a); const base = D.VERB_MODES[a.verb] || []; const ov = t && MODE_OVERRIDE[t.id];
    if (effBand(a) === "solo") return ["solo"];
    const list = ov || base; const bm = D.BAND_MODES[effBand(a)];
    const r = list.filter(m => bm.includes(m));
    return r.length ? r : list;
  };
  // team shapes that add up to the band's player range
  function teamChoices(a) {
    const b = byId(D.BANDS, effBand(a)); const [lo, hi] = b.range;
    const nums = ['2', '3', '4', '6'], sizes = ['1', '2', '3', '4', '5', '6', '8', '10', '12', '16'];
    if (b.id === 'big') return { squads: ['1', '2', '3', '4'], nums: [], sizes: ['1', '2', '3', '4'] };
    const ok = (n, s) => { const tot = n * s; return tot >= lo && tot <= hi; };
    const nOk = nums.filter(n => sizes.some(s => ok(+n, +s)));
    const sFor = n => sizes.filter(s => ok(+n, +s));
    return { nums: nOk, sizes: sFor(+(a.numTeams || nOk[0])), sFor };
  }
  const visitMax = a => { const v = D.VISITS.find(x => x[0] === a.visit); return v ? v[2] : 999; };
  /* Match or mission length is asked only for a game built from matches or missions: its structure is one of those AND its setup is one that is built that way (not a roam-the-world, hangout or tycoon-style setup). */
  const usesRoundLen = a => { const t = typeObj(a); return !!t && (a.structure === 'matches' || a.structure === 'missions') && (t.st === 'matches' || t.st === 'missions'); };
  /* Nothing to tick when the setup has no extras to offer. */
  const alsoNeeded = a => tickList(a).length > 0;
  /* The visit length is asked unless the setup itself fixes it (a setup that names one in its data). */
  const sessionNeeded = a => { const t = typeObj(a); return !(t && t.visit); };
  const roundLenOptions = a => D.ROUNDLENS.filter(r => r[2] <= visitMax(a));
  const sizeLabel = v => (D.SIZES.find(s => s[0] === v) || [0, null])[1];
  const lc = s => s.charAt(0).toLowerCase() + s.slice(1);

  function derivedProgress(a) { const d = {}; const tk = new Set(ticks(a)); for (const p of D.PROGRESS) { if (!p.from || !tk.has(p.from)) continue; if (p.id === 'stronger' && a.structure === 'matches') continue; d[p.id] = true; } return d; }
  function progressAll(a) { return Object.assign({}, a.progress || {}, derivedProgress(a)); }

  function newState() { return { pitch: '', playsLike: '', desc: '', descDone: false, bandGuess: false, band: null, showAll: false, phases: null, verb: null, type: null, also: {}, structure: null, progress: {}, mode: null, numTeams: null, teamSize: null, size: null, age: null, visit: null, roundLen: null, q: {} }; }

  function selectType(a, verb, typeId) {
    const changed = a.type !== typeId || a.verb !== verb;
    a.verb = verb; a.type = typeId;
    const t = typeObj(a);
    if (!t) return;
    if (a.band && !typeBandOk(t, a.band)) a.showAll = true;
    if (changed) {
      const valid = new Set(tickList(a).map(x => x.id));
      const keep = {};
      for (const k of Object.keys(a.also)) if (a.also[k] && valid.has(k)) keep[k] = true;
      for (const k of (t.pre || [])) if (valid.has(k)) keep[k] = true;
      a.also = keep;
      a.structure = null; a.mode = null; a.numTeams = null; a.teamSize = null;
      a.visit = t.visit || a.visit || null;
      a.q = {};
    }
    normalizeFirst(a, t);
    normalize(a);
  }
  function normalizeFirst(a, t) {
    const modes = allowedModes(a);
    if (!a.mode || !modes.includes(a.mode)) a.mode = modes.includes(t.mode) ? t.mode : modes[0];
    const so = structureOptions(a);
    if (!a.structure || !so.some(x => x.id === a.structure)) a.structure = so.some(x => x.id === t.st) ? t.st : so[0].id;
    if (!a.visit) a.visit = t.visit || '30';
  }

  function normalize(a) {
    if (a.age) a.age = ratingId(a.age) || null; // an old age group reads as its nearest rating (age-rating.js)
    if (a.verb && a.band && !a.type) { const o = autoOption(a); if (o) { selectType(a, a.verb, o.id); return a; } }
    if (a.type && !typeObj(a)) a.type = null;
    if (a.type && !a.showAll && a.band && !typeBandOk(typeObj(a), a.band)) a.type = null;
    const t = typeObj(a);
    if (!t) return a;
    const valid = new Set(tickList(a).map(x => x.id));
    for (const k of Object.keys(a.also)) if (!valid.has(k)) delete a.also[k];
    normalizeFirst(a, t);
    const po = new Set(progressOptions(a).map(x => x.id));
    for (const k of Object.keys(a.progress)) if (!po.has(k)) delete a.progress[k];
    const d = derivedProgress(a);
    if (Object.keys(d).length && a.progress.none) delete a.progress.none;
    if (a.progress.none) for (const k of Object.keys(a.progress)) if (k !== 'none') delete a.progress[k];
    const eb = effBand(a);
    if (eb !== 'big') a.phases = null;
    else if (a.phases && !D.PHASES.some(p => p[0] === a.phases)) a.phases = null;
    if (a.mode !== 'teams') { a.numTeams = null; a.teamSize = null; }
    else {
      const tc = teamChoices(a);
      if (eb === 'big') { a.numTeams = null; if (!tc.squads.includes(a.teamSize)) a.teamSize = '4'; }
      else {
        if (!tc.nums.includes(a.numTeams)) a.numTeams = tc.nums.includes('2') ? '2' : tc.nums[0];
        const sf = tc.sFor(+a.numTeams);
        if (!sf.includes(a.teamSize)) a.teamSize = sf.includes('4') ? '4' : sf[0];
      }
      a.size = null;
    }
    if (a.mode === 'solo' || a.mode === 'teams' || eb !== 'any') a.size = null;
    else if (!a.size) a.size = a.mode === 'coop' ? '2-4' : '5-8';
    if (!usesRoundLen(a)) a.roundLen = null;
    else if (!roundLenOptions(a).some(r => r[0] === a.roundLen)) a.roundLen = null;
    // drop answers to questions that are not visible or whose option is gone (three passes: visibility depends on earlier answers)
    for (let i = 0; i < 3; i++) {
      const qs = questions(a);
      const ok = {};
      for (const q of qs) ok[q.id] = q;
      for (const k of Object.keys(a.q)) {
        const q = ok[k];
        if (!q) { delete a.q[k]; continue; }
        if (q.text) continue;
        const vals = Array.isArray(a.q[k]) ? a.q[k] : [a.q[k]];
        const valid2 = vals.filter(v => q.options.some(o => o.value === v));
        if (!valid2.length) delete a.q[k]; else a.q[k] = q.multi ? valid2 : valid2[0];
      }
    }
    return a;
  }

  // ---------- Level 4 questions ----------
  function hasOwn(a, qid) { return forgeTypes(a).some(f => f.questions.some(q => q.id === qid)); }
  function ownCount(a) { return forgeTypes(a).reduce((n, f) => n + f.questions.length, 0); }
  function roundsMode(a) {
    if (a.structure !== 'matches' || a.mode === 'social') return null;
    if (hasOwn(a, 'rounds')) return a.q.rounds === 'series' ? 'target' : a.q.rounds === 'single' ? 'one' : null;
    return a.q.loop_rounds || null;
  }
  /* How the answers the route added to the thin questions read in the summary (the labels themselves are in the question data). */
  const OPTION_LINE = {
    'loadout:class': 'Weapons: players pick a class or hero that comes with its own gear.',
    'loadout:buy': 'Weapons: players buy weapons and gear in a buy phase each round.',
    'respawns:limited': 'Respawns: players get a few lives, then they are out.',
    'respawns:wave': 'Respawns: players come back together in waves at set times.',
    'zone:moving': 'Play area: a zone that moves around the map.',
    'reboot:limited': 'Revives: teammates can be revived, but only a limited number of times.',
    'seeker_weapon:touch': 'Catching: seekers catch hiders by touching them.',
    'shop:npc': 'Spending: players buy things from a shop character they talk to.',
    'vehicle_type:both': 'Getting around: on foot and in vehicles.',
    'format:checkpoints': 'Race layout: checkpoints that can be reached in any order.'
  };
  const yn = v => (v ? 'yes' : 'no');
  const FROM_ALSO = 'from your "What else is in your game?" answers';

  function adapt(q, a) {
    const o = { id: q.id, prompt: q.prompt, options: q.options.map(x => ({ value: x.value, label: x.label, line: OPTION_LINE[q.id + ':' + x.value] })), own: true };
    const A = a.also || {}, P = progressAll(a);
    const auto = (val, why) => { o.auto = val; o.autoWhy = why || FROM_ALSO; };
    switch (q.id) {
      case 'combat': auto(yn(A.combat)); break;
      case 'economy': auto(yn(A.economy)); break;
      case 'gating': auto(yn(P.unlock)); o.autoWhy = 'from "How do players progress?"'; break;
      case 'persistence': auto(yn(P.keep)); o.autoWhy = 'from "How do players progress?"'; break;
      case 'puzzles': auto(yn(A.puzzles)); break;
      case 'narrative': auto(yn(A.story)); break;
      case 'chaser': auto(yn(A.threat)); break;
      case 'base_expansion': auto(yn(A.building)); break;
      case 'team_mode': auto(a.mode === 'teams' ? 'teams' : 'ffa', 'from how players play together'); break;
      case 'squad_size': if (a.mode === 'teams') auto(a.teamSize === '1' ? 'solo' : a.teamSize === '2' ? 'duo' : 'squad', 'from how players play together'); else if (a.mode === 'ffa') auto('solo', 'from how players play together'); break;
      case 'size': if (a.mode === 'teams') auto(a.teamSize === '1' ? '1v1' : a.teamSize === '2' ? '2v2' : 'squad', 'from how players play together'); else auto('1v1', 'from how players play together'); break;
      /* The extra answers the route added to the thin questions now live in the question data itself (uefn_device_logic.json); the buy phase is only offered when upgrades are ticked in a match game. */
      case 'loadout': if (!(A.economy && a.structure === 'matches')) o.options = o.options.filter(x => x.value !== 'buy'); break;
      case 'fuel': o.when = !(a.q.vehicle_type && a.q.vehicle_type === 'onfoot'); o.dependsOn = 'vehicle_type'; break;
    }
    return o;
  }

  const loopOpt = (value, label, line) => ({ value, label, line });

  function questions(a) {
    const t = typeObj(a);
    if (!t) return [];
    const A = a.also || {};
    const out = [];
    const seen = new Set();
    for (const f of forgeTypes(a)) for (const q of f.questions) {
      if (seen.has(q.id)) continue; seen.add(q.id);
      const o = adapt(q, a);
      if (o.when === false) continue;
      out.push(o);
    }
    if (t.variants) out.unshift({ id: 'arrange', prompt: t.ask, options: t.variants.map(v => ({ value: v.id, label: v.label, like: v.like || null })), arrange: true });
    const noOwn = ownCount(a) === 0;
    const econOwn = hasOwn(a, 'economy') || hasOwn(a, 'currency_source') || hasOwn(a, 'shop');
    // what you earn
    if (!econOwn && (A.economy || noOwn)) {
      if (A.economy) {
        const opts = [];
        if (a.q.loadout === 'buy') opts.push(loopOpt('buycredits', 'Credits each round to spend in the buy phase', 'Earning: players get credits each round and spend them in the buy phase.'));
        opts.push(loopOpt('upgrades', 'Currency to spend on upgrades that make them stronger', 'Earning: players collect currency and spend it on upgrades that make them stronger.'));
        opts.push(loopOpt('gear', 'Currency to buy items and gear', 'Earning: players collect currency and spend it on items and gear.'));
        opts.push(loopOpt('areas', 'New items or areas to unlock', 'Earning: players unlock new items or areas as they go.'));
        opts.push(loopOpt('cosmetic', 'Cosmetics to show off', 'Earning: players unlock cosmetics to show off.'));
        /* The only one that goes with no other (route.js): in a test of 20 games two had nothing to earn and could not say so. */
        opts.push(loopOpt('none', 'Nothing to earn, buy or unlock', 'Earning: nothing. There is no money in the game, and nothing to buy or unlock.'));
        out.push({ id: 'loop_earn', prompt: 'What do players earn, buy or unlock?', multi: true, options: opts });
      } else {
        out.push({ id: 'loop_earn', prompt: 'What do players get for playing?', options: [
          loopOpt('score', 'Points only: playing is the reward', 'Reward: points only, playing is the reward.'),
          loopOpt('rank', 'A rank or title that shows how good they are', 'Reward: a rank or title that shows how good they are.'),
          loopOpt('cosmetic', 'Cosmetics to show off, nothing that changes how it plays', 'Reward: cosmetics to show off, nothing that changes how it plays.'),
          loopOpt('collect', 'Things to find and keep (collectibles)', 'Reward: collectibles to find and keep.'),
          loopOpt('fun', 'Nothing, it is just for fun', 'Reward: nothing extra, it is just for fun.')] });
      }
    }
    if (a.verb === 'build') out.push({ id: 'loop_what', prompt: 'What do players run, sell or collect? (one line, optional)', text: true, optional: true, line: v => 'What it is about: ' + v.trim() + '.' });
    if (t.list) out.push({ id: 'loop_list', prompt: 'What are the minigames or rounds? (one per line, optional)', text: true, multiline: true, optional: true });
    // rounds
    if (a.structure === 'matches' && a.mode !== 'social' && !hasOwn(a, 'rounds')) {
      out.push({ id: 'loop_rounds', prompt: 'How many rounds make up one game?', options: [
        loopOpt('one', 'One round decides it', 'Rounds: one round decides the game.'),
        loopOpt('fixed', 'A set number of rounds, then compare', 'Rounds: a set number of rounds, then the totals are compared.'),
        loopOpt('target', 'Rounds go on until someone reaches a target', 'Rounds: they go on until someone reaches a target number of round wins.')] });
    }
    const rm = roundsMode(a);
    if (rm === 'fixed' || rm === 'target') {
      out.push({ id: 'loop_rounds_n', prompt: rm === 'fixed' ? 'How many rounds?' : 'First to how many round wins?', options: [3, 5, 7, 10, 15].map(n => loopOpt(String(n), String(n), rm === 'fixed' ? `Rounds: ${n} rounds in a game.` : `Rounds: first to ${n} round wins.`)) });
    }
    // how it ends
    if (!hasOwn(a, 'win_condition')) {
      const solo = a.mode === 'solo', coop = a.mode === 'coop', social = a.mode === 'social';
      const compet = ['ffa', 'teams', 'one'].includes(a.mode);
      const mt = a.structure === 'matches', ms = a.structure === 'missions', open = a.structure === 'world' || a.structure === 'base';
      const opts = [];
      const w = (v, l, line) => opts.push(loopOpt(v, l, line));
      if (social) w('nowin', 'There is no winning: it is a place to be', 'Winning: there is no winning, it is a place to be together.');
      else if (rm === 'target') {
        const n = a.q.loop_rounds_n || (hasOwn(a, 'rounds') ? null : null);
        out.push({ id: 'loop_win', prompt: 'How does a player or team win?', auto: 'firstto', autoShow: true, autoWhy: 'from the rounds you chose', options: [loopOpt('firstto', n ? `First to ${n} round wins` : 'First to the target number of round wins', n ? `Winning: first to ${n} round wins.` : 'Winning: first to the target number of round wins.')] });
      } else if (rm === 'fixed') {
        if (coop) w('together', 'The team wins together by beating all the rounds', 'Winning: the team wins together by beating all the rounds.');
        else { w('acrossrounds', 'Most points across all rounds', 'Winning: the most points across all rounds.'); w('mostwins', 'Most rounds won', 'Winning: the most rounds won.'); }
      } else {
        if (mode1(a, 'one') && mt) w('hunterwin', 'The hunter wins by catching everyone; the others win by lasting until time runs out', 'Winning: the hunter wins by catching everyone, the others win by lasting until time runs out.');
        if (['ffa', 'teams'].includes(a.mode) && mt && ['fight', 'survive', 'party'].includes(a.verb) && (!a.q.respawns || a.q.respawns === 'out')) w('last', 'Last player or team standing', 'Winning: the last player or team still standing.');
        if (['ffa', 'teams', 'solo'].includes(a.mode) && (mt || ms)) w('firstscore', 'First to reach a score', 'Winning: first to reach a target score.');
        if (!open && !social && a.mode !== 'one') w('timed', 'Highest score when time runs out', 'Winning: the highest score when time runs out.');
        if (coop && (mt || ms)) { w('together', 'The team wins together by finishing the goal', 'Winning: the team wins together by finishing the goal.'); w('beatclock', 'The team wins by finishing before time runs out', 'Winning: the team wins by finishing before time runs out.'); }
        if ((solo || coop) && ['fight', 'survive'].includes(a.verb) && (mt || ms)) w('survive', 'Win by surviving until time ends or the last wave', 'Winning: survive until time ends or the last wave is beaten.');
        if (a.verb === 'move' && ['ffa', 'teams', 'solo'].includes(a.mode)) w('finish', 'Reach the finish first (or, alone, reach it at all)', 'Winning: reach the finish first.');
        if (ms && (solo || coop)) w('complete', 'Complete the last mission', 'Winning: complete the last mission.');
        if (A.story && (solo || coop) && !mt) w('story', 'Reach the end of the story', 'Winning: reach the end of the story.');
        if (solo && !open) w('best', 'Beat your own best score or time', 'Winning: beat your own best score or time.');
        if (open) w('endless', 'Never ends: keep going and keep growing', 'Winning: it never ends, players keep going and keep growing.');
        if (!open && !social && !/win|last|left/i.test(t.label + ' ' + t.setup)) w('nowin', 'There is no winning: it is just for fun', 'Winning: there is no winning, it is just for fun.');
        if (!opts.length) w('timed', 'Highest score when time runs out', 'Winning: the highest score when time runs out.');
      }
      if (opts.length) out.push({ id: 'loop_win', prompt: 'How does a player or team win?', options: opts });
      if (a.q.loop_win === 'firstscore') out.push({ id: 'loop_target', prompt: 'First to how many points?', options: [5, 10, 15, 25, 50, 100].map(n => loopOpt(String(n), String(n), `Winning: first to ${n} points.`)) });
    }
    const cap = D.AGE_CAP[a.age] || D.AGE_CAP.pegi18;
    const rating = ratingOf(a.age);
    if (A.threat) {
      const o = D.SCARE.filter(x => x.lvl <= cap.scare).map(x => loopOpt(x.id, x.label, x.line));
      const note = rating && rating.caps.scare < 5 ? `For ${rating.pegi} the scarier options are left out.` : '';
      out.push({ id: 'loop_scare', prompt: 'How scary should the threat be?', note, options: o });
    }
    if (a.verb === 'fight' || A.combat || A.bosses) {
      const sv = a.q.loop_scare; const vcap = Math.min(cap.violence, !A.threat || !sv ? 4 : (sv === "cosy" || sv === "spooky") ? 1 : sv === "tense" ? 3 : 4);
      const o = D.VIOLENCE.filter(x => x.lvl <= vcap).map(x => loopOpt(x.id, x.label, x.line));
      const note = (A.threat && sv && vcap < cap.violence) ? 'Limited by the scare level you chose: a gentle threat goes with gentler fighting.' : rating && rating.caps.violence < 4 ? `For ${rating.pegi} only fighting up to that rating is offered.` : '';
      out.push({ id: 'loop_violence', prompt: 'How violent is the fighting?', note, options: o });
    }
    if (A.threat || (a.verb === 'survive' && (a.q.loop_scare === 'scary' || a.q.loop_scare === 'intense'))) {
      const o = [loopOpt('none', 'No flashing or strobing lights', 'Flashing lights: none, no flashing or strobing.')];
      if (cap.flicker) o.push(loopOpt('warned', 'Some flicker or flashes, with a warning screen at the start', 'Flashing lights: some flicker or flashes, with a warning screen at the start.'));
      out.push({ id: 'loop_flicker', prompt: 'Will it use flickering or flashing lights?', note: cap.flicker ? '' : 'Flicker and strobe effects are kept out for young players.', options: o });
    }
    for (const q of out) if (q.auto === undefined && !q.text && !q.multi && q.options.length === 1) { q.auto = q.options[0].value; q.autoShow = true; q.autoWhy = 'the only option that fits'; }
    return out;
  }
  function mode1(a, m) { return a.mode === m; }

  function qValue(a, q) { return q.auto !== undefined ? q.auto : a.q[q.id]; }
  function visibleRulesQuestions(a) { return questions(a); }
  function qLines(a) {
    const lines = { rules: [], win: [], about: [] };
    for (const q of questions(a)) {
      if (q.id === 'arrange') continue;
      if (q.auto !== undefined && !q.autoShow) continue;
      const v = qValue(a, q);
      if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
      let bucket = ['loop_rounds', 'loop_rounds_n', 'loop_win', 'loop_target', 'win_condition', 'rounds'].includes(q.id) ? 'win' : ['loop_what', 'loop_list'].includes(q.id) ? 'about' : 'rules';
      if (q.id === 'loop_list') {
        const items = String(v).split('\n').map(s => s.trim()).filter(Boolean);
        if (!items.length) continue;
        lines.about.push(`Minigames or rounds (${items.length}): ` + items.map((s, i) => `${i + 1}. ${s}`).join('; ') + '.');
        continue;
      }
      if (q.text) { if (String(v).trim()) lines[bucket].push(q.line ? q.line(String(v)) : String(v)); continue; }
      const vals = Array.isArray(v) ? v : [v];
      for (const val of vals) {
        const o = q.options.find(x => x.value === val);
        if (!o) continue;
        let line = o.line || `${q.prompt} ${o.label}.`;
        if (q.id === 'loop_rounds_n' && roundsMode(a) === 'target') continue;
        if (q.id === 'loop_win' && val === 'firstto' && a.q.loop_rounds_n) line = `Winning: first to ${a.q.loop_rounds_n} round wins.`;
        if (q.id === 'rounds' || q.id === 'win_condition' || (q.own && !o.line)) line = `${q.prompt} ${o.label}.`;
        lines[bucket].push(line);
      }
    }
    return lines;
  }

  // ---------- steps ----------
  function stepsFor(a) {
    const s = ['verb', 'describe', 'players', 'age'];
    if (!isAuto(a)) s.push('type');
    if (a.type) {
      if (alsoNeeded(a)) s.push('also');
      if (structureOptions(a).length > 1) s.push('structure');
      s.push('progress');
      if (whoNeeded(a)) s.push('who');
      if (effBand(a) === 'big') s.push('phases');
      if (sessionNeeded(a) || usesRoundLen(a)) s.push('session');
      if (questions(a).some(q => q.auto === undefined)) s.push('rules');
      s.push('summary');
    }
    return s;
  }
  // "How do players play together?" is only asked when the player count and setup leave more than one sensible answer.
  function whoNeeded(a) {
    const eb = effBand(a);
    if (eb === 'solo') return false;
    return allowedModes(a).length > 1 || a.mode === 'teams' || eb === 'any';
  }
  // one short line for the next screen when the together screen is skipped
  function whoNote(a) {
    const eb = effBand(a);
    if (eb === 'solo' || a.mode === 'solo') return 'One player, from the player-count screen.';
    return 'Players: ' + whoShort(a).toLowerCase() + ', ' + byId(D.BANDS, eb).short.toLowerCase() + ' (the only way this setup is played).';
  }
  const STEP_TITLE = { verb: 'What players do', describe: 'How it plays', players: 'How many players', age: 'Age rating', type: 'Closest setup', also: 'What else is in it', structure: 'How it is structured', progress: 'How players progress', who: 'Playing together', phases: 'Big match flow', session: 'Session length', rules: 'Rules and winning', summary: 'Game design summary' };

  function stepComplete(a, step) {
    switch (step) {
      case 'verb': return !!a.verb;
      /* The description is optional: used, or skipped. A game already past the player count (saved before this step) counts as done. */
      case 'describe': return !!a.descDone || !!a.band;
      case 'players': return !!a.band;
      case 'age': return !!a.age;
      case 'type': return !!a.type;
      case 'also': return true;
      case 'structure': return !!a.structure;
      case 'progress': return Object.keys(progressAll(a)).length > 0;
      case 'who': {
        if (!a.mode) return false;
        if (a.mode === 'teams' && (!a.teamSize || (effBand(a) !== 'big' && !a.numTeams))) return false;
        if (a.mode !== 'teams' && a.mode !== 'solo' && effBand(a) === 'any' && !a.size) return false;
        return true;
      }
      case 'phases': return effBand(a) !== 'big' || !!a.phases;
      case 'session': return !!a.visit && !(usesRoundLen(a) && !a.roundLen);
      case 'rules': return questions(a).every(q => q.auto !== undefined || q.optional || (q.multi ? (a.q[q.id] || []).length : a.q[q.id] !== undefined));
      default: return true;
    }
  }
  function missing(a, step) {
    if (step === 'describe') return stepComplete(a, 'describe') ? [] : ['a description (or skip it)'];
    if (step === 'who') return stepComplete(a, 'who') ? [] : ['how players play together'];
    if (step === 'phases') return stepComplete(a, 'phases') ? [] : ['how a big match plays out'];
    if (step === 'session') {
      const m = [];
      if (!a.visit) m.push('session length');
      if (usesRoundLen(a) && !a.roundLen) m.push(a.structure === 'matches' ? 'match length' : 'mission length');
      return m;
    }
    if (step === 'rules') return questions(a).filter(q => !(q.auto !== undefined || q.optional || (q.multi ? (a.q[q.id] || []).length : a.q[q.id] !== undefined))).map(q => q.prompt);
    return [];
  }

  // ---------- path ----------
  function pathCrumbs(a) {
    const c = [];
    const v = verbObj(a); if (v) c.push({ label: v.label, step: 'verb' });
    if (a.band) c.push({ label: byId(D.BANDS, effBand(a)).short, step: 'players' });
    if (a.age) c.push({ label: (ratingOf(a.age) || {}).pegi || a.age, step: "age" });
    const t = typeObj(a); if (t) c.push({ label: t.label, step: 'type' });
    if (t) {
      const tk = ticks(a).filter(k => (D.TICKS_BY_VERB[a.verb] || []).includes(k));
      c.push({ label: tk.length ? tk.map(k => SHORT[k]).join(' + ') : 'No extras', step: 'also' });
      if (a.structure) c.push({ label: byId(D.STRUCTURES, a.structure).label, step: 'structure' });
      const pk = Object.keys(progressAll(a));
      if (pk.length) c.push({ label: pk.map(k => byId(D.PROGRESS, k).label.split(' (')[0].split(':')[0]).join(' + '), step: 'progress' });
      if (a.mode && whoNeeded(a)) c.push({ label: whoShort(a), step: 'who' });
      const vs = D.VISITS.find(x => x[0] === a.visit);
      if (vs) c.push({ label: 'Session: ' + vs[1].toLowerCase(), step: 'session' });
    }
    return c;
  }
  function teamsText(a) { return a.numTeams ? Array(parseInt(a.numTeams, 10)).fill(a.teamSize).join(' vs ') : ''; }
  const SQUAD = { 1: 'solos', 2: 'duos', 3: 'trios', 4: 'squads of 4' };
  function atOnce(a) {
    const eb = effBand(a), b = byId(D.BANDS, eb);
    if (a.mode === 'solo') return 'just one player';
    if (a.mode === 'teams' && eb !== 'big') return `${a.numTeams * a.teamSize} players (${teamsText(a)})`;
    if (eb === 'any') return sizeLabel(a.size);
    return b.short;
  }
  function whoShort(a) {
    const m = byId(D.MODES, a.mode).label;
    if (a.mode === 'teams') return effBand(a) === 'big' ? 'Teams: ' + SQUAD[a.teamSize] : 'Teams ' + teamsText(a);
    return m;
  }

  // ---------- summary ----------
  function summary(a) {
    const S = [];
    const add = (id, title, step, lines) => { lines = lines.filter(Boolean); const seen = new Set(); lines = lines.filter(l => !seen.has(l) && seen.add(l)); if (lines.length) S.push({ id, title, step, lines }); };
    const v = verbObj(a), t = typeObj(a);
    if (!t) return { title: 'GAME DESIGN SUMMARY', sections: [], text: '', md: '' };
    add('idea', 'Your idea', 'verb', pitchOn() && a.pitch && a.pitch.trim() ? [`In one sentence: ${a.pitch.trim()}`] : []);
    const av = t.variants && a.q.arrange ? t.variants.find(x => x.id === a.q.arrange) : null;
    add('activity', 'What players do', 'type', [`Main activity: ${lc(v.doing)}.`, `Game type: ${t.label}. ${t.setup}`, av ? `Arranged as: ${lc(av.label.replace(/ \((NEW|anomaly spotting, NEW)\)/, ''))}.` : null]);
    const tk = ticks(a).filter(k => (D.TICKS_BY_VERB[a.verb] || []).includes(k));
    add('extras', 'What else is in it', 'also', tk.length ? tk.map(k => byId(D.TICKS, k).line) : [`No extras: the game stays focused on ${lc(t.label)}.`]);
    add('structure', 'How it is structured', 'structure', [D.STRUCT_LINE[a.structure]]);
    const rl = D.ROUNDLENS.find(r => r[0] === a.roundLen);
    const P = progressAll(a);
    const pl = D.PROGRESS.filter(p => P[p.id]).map(p => p.line);
    if (!P.keep && !P.none && !P.build) pl.push('Nothing is saved between visits.');
    add('progress', 'How players progress', 'progress', pl);
    add('band', 'How many players', 'players', [`Players at once: ${atOnce(a)}.`]);
    const age = ratingOf(a.age), vis = D.VISITS.find(x => x[0] === a.visit);
    add('age', 'Age rating', 'age', age ? [`Age rating: ${ratingLabel(age.id)}.`, ...CATEGORIES.map(([k, label]) => `${label}: ${lc(age.rules[k]).replace(/\.$/, '')}.`)] : []);
    const who = [];
    const eb = effBand(a);
    if (a.mode === 'solo') who.push('Players: solo, one player.');
    if (a.mode === 'coop') who.push('Players: co-op, players team up against the game.');
    if (a.mode === 'ffa') who.push('Players: free-for-all, every player plays for themselves.');
    if (a.mode === 'teams') who.push(eb === 'big' ? `Players: teams, played as ${SQUAD[a.teamSize]}.` : `Players: ${a.numTeams} teams of ${a.teamSize} (${teamsText(a)}), ${parseInt(a.numTeams, 10) * parseInt(a.teamSize, 10)} players in all.`);
    if (a.mode === 'one') who.push('Players: one against the rest, where one player is the hunter, monster or boss.');
    if (a.mode === 'social') who.push('Players: everyone together with no sides.');
    add('who', 'How players play together', whoNeeded(a) ? 'who' : 'players', who);
    const ph = D.PHASES.find(p => p[0] === a.phases); if (ph && eb === 'big') add('phases', 'How a big match plays out', 'phases', [ph[2]]);
    const se = [];
    if (vis) se.push(`A typical play session lasts ${lc(vis[1])}.`);
    if (rl && a.structure === 'matches') se.push(`Each match lasts about ${rl[1].replace('About ', '').toLowerCase()}.`);
    if (rl && a.structure === 'missions') se.push(`Each mission takes about ${rl[1].replace('About ', '').toLowerCase()}.`);
    add('session', 'How long a session lasts', 'session', se);
    const ql = qLines(a);
    add('rules', 'Rules', 'rules', ql.rules);
    add('win', 'Rounds and winning', 'rules', ql.win);
    add('about', 'What the game is about', 'rules', ql.about);
    const ORDER = ['idea', 'band', 'age', 'activity', 'extras', 'structure', 'progress', 'who', 'phases', 'session', 'rules', 'win', 'about'];
    S.sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));
    const text = ['GAME DESIGN SUMMARY', ''].concat(...S.map(s => [s.title.toUpperCase(), ...s.lines.map(l => '- ' + l), ''])).join('\n').trim() + '\n';
    const md = ['# Game design summary', ''].concat(...S.map(s => ['## ' + s.title, '', ...s.lines.map(l => '- ' + l), ''])).join('\n').trim() + '\n';
    return { title: 'GAME DESIGN SUMMARY', sections: S, text, md };
  }

  // choices list for the plain "what I picked" view
  function choices(a) {
    const rows = [];
    const v = verbObj(a), t = typeObj(a);
    if (pitchOn() && a.pitch && a.pitch.trim()) rows.push(['One sentence', a.pitch.trim(), 'verb']);
    if (v) rows.push(['Level 1: players do', v.label, 'verb']);
    if (a.band) rows.push(['Players at once', bandObj(a).label + (effBand(a) !== a.band ? ' (the setup you picked does not fit, so no limit applies)' : ''), 'players']);
    if (a.age) rows.push(['Age rating', ratingLabel(a.age), 'age']);
    if (t) rows.push(['Level 2: type', t.label + (t.n ? ' (NEW)' : ''), 'type']);
    rows.push(['Level 3: what else', ticks(a).map(k => SHORT[k]).join(', ') || 'none', 'also']);
    if (a.structure) rows.push(['Level 3: structure', byId(D.STRUCTURES, a.structure).label, 'structure']);
    rows.push(['Level 3: progress', Object.keys(progressAll(a)).map(k => byId(D.PROGRESS, k).label).join('; '), 'progress']);
    if (a.mode) rows.push(['Level 3: playing together', whoShort(a), whoNeeded(a) ? 'who' : 'players']);
    if (D.PHASES.find(p => p[0] === a.phases) && effBand(a) === 'big') rows.push(['Level 3: big match flow', D.PHASES.find(p => p[0] === a.phases)[1], 'phases']);
    const vsr = D.VISITS.find(x => x[0] === a.visit); if (vsr) rows.push(['Level 3: session length', vsr[1], 'session']);
    const rlr = D.ROUNDLENS.find(r => r[0] === a.roundLen); if (rlr && usesRoundLen(a)) rows.push(['Level 3: ' + (a.structure === 'matches' ? 'match' : 'mission') + ' length', rlr[1], 'session']);
    for (const q of questions(a)) {
      const val = qValue(a, q);
      if (val === undefined || val === '') continue;
      const shown = q.text ? String(val).split('\n').filter(Boolean).join(' / ') : (Array.isArray(val) ? val : [val]).map(x => (q.options.find(o => o.value === x) || {}).label).join('; ');
      rows.push(['Level 4: ' + q.prompt.replace(/ \(.*\)$/, ''), shown + (q.auto !== undefined ? ' (from earlier answers)' : ''), 'rules']);
    }
    return rows;
  }

  // ---------- describe-it suggestions ----------
  function suggest(text) {
    const words = (text || '').toLowerCase().replace(/[^a-z0-9\- ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
    if (!words.length) return [];
    const res = [];
    for (const verb of Object.keys(D.TYPES)) for (const t of D.TYPES[verb]) {
      if (t.basics) continue;
      const hay = (t.kw + ' ' + t.label + ' ' + t.setup).toLowerCase();
      let score = 0;
      for (const w of words) if (hay.includes(w)) score += (t.kw || '').toLowerCase().includes(w) ? 3 : 1;
      const vlabel = (byId(D.VERBS, verb).label + ' ' + byId(D.VERBS, verb).line).toLowerCase();
      for (const w of words) if (vlabel.includes(w)) score += 0.5;
      if (score >= 2) res.push({ verb, type: t.id, label: t.label, score, n: !!t.n });
    }
    return res.sort((x, y) => y.score - x.score).slice(0, 5);
  }

  // all forge ids reachable from the route
  function reachable() {
    const set = new Set();
    for (const v of Object.keys(D.TYPES)) for (const t of D.TYPES[v]) for (const id of t.allMaps) set.add(id);
    return set;
  }

  const api = { whoNeeded, whoNote, effMaps, isAuto, autoOption, bandObj, effBand, typeBandOk, fitting, countFor, typeOptions, structureOptions, progressOptions, teamChoices, atOnce, SQUAD, setForge, newState, selectType, normalize, questions, qValue, stepsFor, stepComplete, missing, STEP_TITLE, pathCrumbs, summary, choices, suggest, reachable, derivedProgress, progressAll, allowedModes, roundLenOptions, usesRoundLen, sessionNeeded, alsoNeeded, typeObj, verbObj, tickList, ticks, roundsMode, whoShort, teamsText, sizeLabel, SHORT };
  return api;
})();
export default RouteEngine;
