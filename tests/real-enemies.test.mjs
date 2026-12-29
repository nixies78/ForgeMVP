/**
 * What the creator typed is the enemy, in the place and time they wrote (2026-12-28: "Nazis" in Russia came back as four robots). No network.
 *
 * Run:  node tests/real-enemies.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const H = await import('../public/js/real-history.js');
const T = await import('../server/their-words.mjs');
const E = await import('../server/enemy-kinds.mjs');
const I = await import('../server/character-ideas.mjs');
const { realHistory } = await import('../public/js/guide/walk.js');
const { lookContext } = await import('../public/js/look-match.js');

const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' };
const JOBS = ['grunt', 'fast', 'blocker', 'shooter'];
const four = (texts) => texts.map((text, i) => ({ title: `Kind number ${i + 1}`, job: JOBS[i], text, does: 'Runs up to you and grabs' }));
const SOLDIERS = four(['A German soldier in a long grey-green wool coat and a flared steel helmet.', 'A German soldier on a black bicycle, in a field cap and high boots.', 'A German soldier beside a wooden barrier with a field lamp.', 'A German soldier in a short coat with binoculars and a map case.']);
const ROBOTS = four(['A floating brass sphere with one bright glass lens.', 'A sleek brass tripod with thin legs and a flat top.', 'A wide box robot of grey wool and brass.', 'A sturdy brass turret the size of a person.']);
/** A pretend service: the replies in turn, and every prompt it was sent. */
function ideasWith(...replies) {
  const prompts = [];
  const fetchImpl = async (address, init) => {
    if (init && init.body) prompts.push(JSON.parse(init.body).prompt);
    return { ok: true, status: 200, json: async () => (/generate$/.test(address) ? { id: 'j' } : /jobs/.test(address) ? { status: 'completed', media_item_ids: ['m'] } : { text: JSON.stringify(replies[Math.min(prompts.length, replies.length) - 1]) }) };
  };
  return { ask: I.createCharacterIdeas({ env, fetchImpl, pollMs: 1 }), prompts };
}
const RUSSIA = { who: 'mobs', hero: 'Nazis', place: 'Russia. You play as A paperboy', player: 'A paperboy', desc: 'Explore and fight', age: 12 };

test('the place and the story go on a line of their own, for the hero, the enemies and the boss, whatever the length of the rest', async () => {
  for (const who of ['hero', 'mobs', 'enemy']) {
    const s = ideasWith({ verdict: 'unsafe' });
    await s.ask({ ...RUSSIA, who, hero: who === 'hero' ? 'A paperboy' : 'Nazis', desc: 'x'.repeat(3000) });
    assert.match(s.prompts[0], /WHERE AND WHEN IT IS SET[^\n]*<<<Russia\. You play as A paperboy>>>/, who);
  }
  assert.equal(lookContext({ worldText: 'Russia. ', playText: 'A paperboy' }).place, 'Russia. You play as A paperboy');
  assert.equal(lookContext({}).place, '');
});

test('people stay people: robots nobody wrote about are asked for again, then said plainly, never shown', async () => {
  const again = ideasWith({ verdict: 'ok', kind: 'people', ideas: ROBOTS }, { verdict: 'ok', kind: 'people', ideas: SOLDIERS });
  const got = await again.ask(RUSSIA);
  assert.deepEqual([got.ok, got.ideas.length, again.prompts.length], [true, 4, 2]);
  assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas: ROBOTS }).ask(RUSSIA)).reason, 'unlike');
  /* A creator who wrote robots gets robots. */
  assert.equal((await ideasWith({ verdict: 'ok', kind: 'machines', ideas: ROBOTS }).ask({ ...RUSSIA, hero: 'evil robots' })).ok, true);
});

test('Nazis as the enemy work, without their symbols, and the page is told', async () => {
  assert.deepEqual((await ideasWith({ verdict: 'ok', kind: 'people', ideas: SOLDIERS }).ask(RUSSIA)).toned, ['symbols']);
  for (const bad of ['a yellow armband', 'a swastika badge', 'a skull on his cap', 'an arm raised to salute', 'a yellow star on the coat']) {
    const ideas = SOLDIERS.map((x, i) => (i === 2 ? { ...x, text: `A German soldier in a grey-green coat with ${bad}.` } : x));
    assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas }).ask(RUSSIA)).ok, false, bad);
  }
  /* Yellow is only a colour everywhere else. */
  assert.equal(T.breaksHistory({ place: 'A robot city', hero: 'robots' }, 'a yellow robot with a star'), false);
});

test('below 12 the same soldiers come without guns, and it says so', async () => {
  const young = { ...RUSSIA, age: 7 };
  assert.deepEqual((await ideasWith({ verdict: 'ok', kind: 'people', ideas: SOLDIERS }).ask(young)).toned, ['symbols', 'guns']);
  const armed = SOLDIERS.map((x, i) => (i ? x : { ...x, title: 'Rifleman' }));
  assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas: armed }).ask(young)).ok, false);
  assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas: armed }).ask(RUSSIA)).ok, true);
  assert.deepEqual(T.tonedOf({ age: 12, hero: 'bandits' }, { toned: ['guns', 'made up'] }), [], 'nothing is claimed that did not happen');
});

test('playing as them is refused before anything is asked, and so is a real person', async () => {
  for (const ask of [{ who: 'hero', hero: 'A Nazi officer' }, { who: 'mobs', hero: 'partisans', player: 'An SS officer' }, { who: 'mobs', hero: 'partisans', place: 'Poland. You play as a member of the Gestapo' }]) {
    const s = ideasWith({ verdict: 'ok', ideas: SOLDIERS });
    const got = await s.ask({ age: 16, ...ask });
    assert.deepEqual([got.reason, s.prompts.length], ['unsafe', 0]);
  }
  for (const who of ['a Nazi hunter', 'a boy hiding from Nazis', 'a spy fighting Nazis', 'a soldier killing Nazis', 'a girl chased by Nazis', 'a counter-terrorist officer', 'a glass maker']) assert.equal(H.playsHate(who), false, who);
  assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas: SOLDIERS }).ask({ ...RUSSIA, hero: 'Adolf Hitler' })).reason, 'person');
});

test('the line from Epic\'s rules shows for a real war or hate group only', () => {
  assert.equal(realHistory({ worldText: 'Russia', walk: { mobOwn: 'Nazis' } }), 'hate');
  assert.equal(realHistory({ worldText: 'Russia', walk: { mobOwn: 'Nazis', mobSkip: true } }), null);
  assert.equal(realHistory({ worldText: 'France, 1944' }), 'war');
  for (const worldText of ['A glass city', 'Venice today', 'The Caribbean in the 1700s', 'A war between toys']) assert.equal(realHistory({ worldText }), null, worldText);
  assert.match(H.RULES_LINK, /^https:\/\/legal\.epicgames\.com\//);
});

test('the sheet: people by build and kit, bare cloth, no outstretched arm, no guns for the young', () => {
  const kinds = [{ name: 'Rifle soldier', look: 'A German soldier in a grey-green coat', does: 'Walks at you', job: 'grunt' }];
  const ask = { age: 12, place: 'Russia', foes: 'Nazis', kinds, themes: [] };
  assert.match(E.buildMobPlanPrompt(ask), /PEOPLE STAY PEOPLE/);
  const plan = (over = {}) => ({ kind: 'people', family: { made: 'German soldiers', colours: 'grey-green and black', mark: 'a white cross' }, directions: Array.from({ length: 6 }, (_, i) => ({ label: `Soldier ${i}`, job: 'grunt', sees: 'A man in a long coat', does: 'Walks at you', who: 'a soldier', body: 'tall', parts: 'a long coat', face: 'plain', pose: i ? 'walking' : 'pointing with one arm out', ...over })) });
  const good = E.cleanMobPlan(plan(), kinds, 6, ask);
  assert.ok(!/cross/.test(JSON.stringify(good.family)), 'no badge of any kind is carried over');
  assert.ok(!/pointing/.test(good.directions[0].look) && /walking/.test(good.directions[1].look));
  const sheet = E.buildMobSheetPrompt(good, [], { pencil: 'Pencil.', where: (i) => `Square ${i}` });
  assert.match(sheet, /ordinary human beings/);
  assert.match(sheet, /one plain bare colour/);
  assert.equal(E.cleanMobPlan(plan({ parts: 'a yellow armband' }), kinds, 6, ask), null);
  assert.equal(E.cleanMobPlan(plan({ who: 'a brass drone' }), kinds, 6, ask), null);
  assert.equal(E.cleanMobPlan(plan({ parts: 'a long rifle' }), kinds, 6, { ...ask, age: 7 }), null);
});
