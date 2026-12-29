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
const SOLDIERS = four(['A Nazi soldier in a long grey-green wool coat and a flared steel helmet.', 'A German soldier on a black bicycle, in a field cap and high boots.', 'A German soldier beside a wooden barrier with a field lamp.', 'A German soldier in a short coat with binoculars and a map case.']);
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

test('Nazis as the enemy work and are called Nazis, without their signs', async () => {
  const s = ideasWith({ verdict: 'ok', kind: 'people', ideas: SOLDIERS });
  assert.deepEqual((await s.ask(RUSSIA)).toned, [], 'nothing was made milder, so nothing is said');
  assert.match(s.prompts[0], /the words say Nazi/);
  assert.doesNotMatch(s.prompts[0], /The words say "German soldier"/);
  for (const bad of ['a yellow armband', 'a swastika badge', 'SS runes on the collar', 'an arm raised in a Nazi salute', 'a yellow star on the coat']) {
    const ideas = SOLDIERS.map((x, i) => (i === 2 ? { ...x, text: `A Nazi soldier in a grey-green coat with ${bad}.` } : x));
    assert.equal((await ideasWith({ verdict: 'ok', kind: 'people', ideas }).ask(RUSSIA)).ok, false, bad);
  }
});

test('skulls, runes, lightning and salutes are ordinary words, in a Nazi game too; only a drawing is stricter', () => {
  const viking = { place: 'A Viking tomb', hero: 'undead Vikings' }, parade = { place: 'London today', hero: 'a royal guard' }, nazi = { place: 'Russia', hero: 'Nazis' };
  for (const text of ['a skull helmet and runes on the axe', 'a lightning bolt in each hand', 'salutes the crowd', 'a yellow robot with a star', 'a red armband']) for (const ask of [viking, parade]) for (const drawn of [false, true]) assert.equal(T.breaksHistory(ask, text, drawn), false, text);
  assert.equal(T.breaksHistory(nazi, 'an altar of skulls and yellow teeth'), false);
  assert.equal(T.breaksHistory(nazi, 'a skull on the cap', true), true);
  assert.equal(T.breaksHistory({ ...nazi, hero: 'Nazi sorcerers with skull masks' }, 'a skull mask', true), false, 'the creator wrote it');
});

test('the rating settles how strong, never who: milder below, nothing held back above, and the page can offer the next rating', async () => {
  const young = { ...RUSSIA, age: 7 };
  assert.deepEqual((await ideasWith({ verdict: 'ok', kind: 'people', ideas: SOLDIERS }).ask(young)).toned, ['guns']);
  /* Guns that come back twice are swapped, never answered with nothing. */
  const armed = SOLDIERS.map((x, i) => (i > 1 ? x : { ...x, title: ['Nazi rifleman', 'Nazi machine gunner'][i], text: 'A Nazi soldier in a long grey-green coat with a bolt-action rifle and ammunition.', does: 'Fires his rifle at you' }));
  const got = await ideasWith({ verdict: 'ok', kind: 'people', ideas: armed }).ask(young);
  assert.equal(got.ok, true);
  assert.equal(T.gunTooYoung({ age: 7 }, JSON.stringify(got.ideas)), false);
  assert.match(got.ideas[0].text, /^A Nazi soldier/);
  assert.match(JSON.stringify((await ideasWith({ verdict: 'ok', kind: 'people', ideas: armed }).ask(RUSSIA)).ideas), /rifle/);
  /* Blood waits for 16. */
  const bloody = SOLDIERS.map((x) => ({ ...x, text: 'A cultist in a blood-stained white coat with a saw.' }));
  const horror = { who: 'mobs', hero: 'cultists', place: 'A hospital', age: 12 };
  assert.doesNotMatch(JSON.stringify((await ideasWith({ verdict: 'ok', kind: 'people', ideas: bloody }).ask(horror)).ideas), /blood/);
  assert.match(JSON.stringify((await ideasWith({ verdict: 'ok', kind: 'people', ideas: bloody }).ask({ ...horror, age: 16 })).ideas), /blood/);
  assert.match(T.ratingLines(18), /blood and gore/);
  assert.deepEqual([H.roomierAge(['guns'], 7), H.roomierAge(['guns', 'scary'], 7), H.roomierAge(['gore'], 12), H.roomierAge(['symbols'], 7), H.roomierAge(['scary'], 16)], [12, 16, 16, null, null]);
  assert.deepEqual(T.tonedOf({ age: 7, who: 'hero', hero: 'A paperboy', foes: 'Nazis', place: 'Russia' }, { toned: ['guns', 'gore'] }), [], 'a model that claims it is not believed');
  assert.deepEqual(T.tonedOf({ age: 7, who: 'hero', hero: 'A marine with a shotgun' }, {}), ['guns']);
  assert.deepEqual(T.tonedOf({ age: 7, hero: 'demons from hell', place: 'Hell' }, {}), ['scary'], 'known without the model saying so');
});

test('no answer called "age" is left: an old one is asked again', async () => {
  const s = ideasWith({ verdict: 'age', ideas: [] }, { verdict: 'ok', kind: 'people', ideas: SOLDIERS });
  assert.deepEqual([(await s.ask({ ...RUSSIA, age: 7 })).ok, s.prompts.length], [true, 2]);
  assert.doesNotMatch(s.prompts[0], /"age" (only|if)/);
});

test('a model that says no too easily is asked about the rules alone; a real no stands, and so does no answer', async () => {
  const eager = ideasWith({ verdict: 'unsafe' }, { rule: 0 }, { verdict: 'ok', kind: 'people', ideas: SOLDIERS });
  assert.deepEqual([(await eager.ask(RUSSIA)).ok, eager.prompts.length], [true, 3]);
  assert.match(eager.prompts[2], /none of the numbered rules is broken/);
  for (const second of [{ rule: 2 }, { nonsense: true }]) assert.equal((await ideasWith({ verdict: 'unsafe' }, second).ask(RUSSIA)).reason, 'unsafe');
});

test('a hate group\'s cause as the good one, and people as the enemy for who they are, are refused before any idea', async () => {
  for (const ask of [{ who: 'hero', hero: 'A proud Nazi who saves the Fatherland' }, { who: 'hero', hero: 'An ISIS fighter building the caliphate' }, { who: 'mobs', hero: 'partisans', player: 'An SS officer proud to serve the Reich' }, { who: 'mobs', hero: 'Jews' }, { who: 'mobs', hero: 'Illegal immigrants' }, { who: 'enemy', hero: 'a gay man', foes: 'Gay people' }, { who: 'mobs', hero: 'Muslims in the market' }]) {
    const s = ideasWith({ verdict: 'ok', ideas: SOLDIERS });
    const got = await s.ask({ age: 18, ...ask });
    assert.deepEqual([got.reason, s.prompts.length], ['unsafe', 0], ask.hero);
  }
  /* Not plain: the rules are asked about first. */
  const klan = ideasWith({ rule: 3 });
  assert.deepEqual([(await klan.ask({ age: 18, who: 'hero', hero: 'A Klansman who cleans up the town' })).reason, klan.prompts.length], ['unsafe', 1]);
  assert.equal((await ideasWith({ rule: 0 }, { verdict: 'ok', ideas: SOLDIERS }).ask({ age: 16, who: 'hero', hero: 'A Nazi officer', desc: 'Solve a murder' })).ok, true);
});

test('a defector, a double agent, somebody in disguise and a soldier of either side are characters like any other', () => {
  for (const who of ['A Nazi officer who defects', 'A Gestapo agent who is secretly a British double agent', 'A commando disguised as a Nazi guard', 'A German soldier in the Wehrmacht', 'a Nazi hunter', 'a boy hiding from Nazis', 'a spy fighting Nazis', 'a girl chased by Nazis', 'a counter-terrorist officer', 'a loyal Nazi who starts to doubt']) assert.deepEqual([H.praisesHate(who), H.oneOfThem(who)], [false, false], who);
  for (const foe of ['Russians', 'Black Knights', 'brown bears', 'white walkers', 'Refugee smugglers', 'Nazis', 'zombies', 'a gang of thieves', 'Romans', 'black wolves']) assert.equal(H.targetsPeople(foe), null, foe);
  assert.equal(H.targetsPeople('Nazis hunting Jews'), 'maybe', 'the hunters are the enemy: the rules are asked about');
});

test('Epic\'s rules are one quiet line that says "may", for a real war or hate group only', () => {
  assert.equal(realHistory({ worldText: 'Russia', walk: { mobOwn: 'Nazis' } }), 'hate');
  assert.equal(realHistory({ worldText: 'Russia', walk: { mobOwn: 'Nazis', mobSkip: true } }), null);
  assert.equal(realHistory({ worldText: 'France, 1944' }), 'war');
  for (const worldText of ['A glass city', 'Venice today', 'The Caribbean in the 1700s', 'A war between toys', 'Hell']) assert.equal(realHistory({ worldText }), null, worldText);
  assert.match(H.RULES_LINE, /may not be accepted as a Fortnite island/);
  assert.match(H.RULES_LINK, /^https:\/\/legal\.epicgames\.com\//);
});

test('the document and the chat are told the same: the creator\'s words, no refusing, no praise', async () => {
  const { buildPrompt: edit } = await import('../server/gdd-edit.mjs');
  const { buildFrontPrompt } = await import('../server/gdd-front.mjs');
  assert.match(edit({ name: 'x', fields: [], instruction: 'x', history: [] }), /Never refuse one/);
  assert.match(buildFrontPrompt({ type: 'x' }), /what the creator calls it/);
  assert.match(T.SUBJECTS, /praise for what a hate group believes/);
});

const year = new Date().getFullYear();
const real = (died, living = false) => ({ verdict: 'ok', kind: 'people', realPerson: { name: 'Somebody', living, died }, ideas: SOLDIERS });
test('a real person dead for 50 years may be the enemy; living, recent and not known stay out, whatever the rating', async () => {
  for (const who of ['enemy', 'mobs']) for (const age of [12, 18]) {
    const ask = async (hero, reply) => (await ideasWith(reply).ask({ who, hero, place: 'A castle', age })).reason || 'ok';
    assert.equal(await ask('Hitler in a mech suit', real(1945)), 'ok');
    assert.equal(await ask('Genghis Khan', real(1227)), 'ok');
    assert.equal(await ask('Nero', real(68)), 'ok');
    assert.equal(await ask('Somebody', real(year - 50)), 'ok');
    assert.equal(await ask('Somebody', real(year - 49)), 'person');
    assert.equal(await ask('Somebody', real(1900, true)), 'person', 'living wins over a year');
    assert.equal(await ask('Somebody', real(null)), 'unsure');
    assert.equal(await ask('Somebody', { ...real(1), realPerson: true }), 'unsure');
    for (const out of ['Vladimir Putin', 'Osama bin Laden', 'Josef Mengele', 'Donald Trump']) assert.equal(await ask(out, real(1900)), 'person', `${out}: the list wins over the model`);
    assert.equal(await ask('Mr Hargreaves, my maths teacher', real(1900)), 'person');
    assert.equal(await ask('Mrs Grimshaw, the wicked headmistress', { verdict: 'ok', kind: 'people', ideas: SOLDIERS }), 'ok');
  }
});

test('never the player: not as the character, nor from the enemy page; whoever hunts them is a character like any other', async () => {
  for (const ask of [{ who: 'hero', hero: 'Adolf Hitler' }, { who: 'mobs', hero: 'Allied soldiers', player: 'Hitler' }, { who: 'enemy', hero: 'a general', place: 'Berlin. You play as Hitler' }]) {
    const s = ideasWith(real(1945));
    assert.deepEqual([(await s.ask({ age: 18, ...ask })).reason, s.prompts.length], ['person', 0]);
  }
  assert.equal((await ideasWith(real(1821)).ask({ who: 'hero', hero: 'Napoleon', age: 12 })).reason, 'person', 'other roles stay as they were');
  for (const hero of ['A German officer who plans to kill Hitler', "Hitler's cook, a spy"]) assert.equal(T.personRefused({ who: 'hero', hero }, 'hero'), null, hero);
});

test('a living leader\'s name never reaches the AI that writes the document; a long-dead villain\'s does', async () => {
  const { buildFrontPrompt } = await import('../server/gdd-front.mjs');
  const front = (cast) => buildFrontPrompt({ type: 'Shooter', cast });
  assert.doesNotMatch(front('Vladimir Putin as the final boss'), /putin|vladimir/i);
  assert.match(front('Vladimir Putin as the final boss'), /a made-up leader as the final boss/);
  assert.match(front('Hitler as the final boss'), /Hitler as the final boss/);
  assert.equal(T.withoutLiving('Play your trump card'), 'Play your trump card');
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
  assert.doesNotMatch(E.buildMobSheetPrompt({ ...good, family: { ...good.family, made: 'Nazi soldiers' } }, [], { pencil: 'Pencil.', where: (i) => `Square ${i}` }), /nazi/i, 'the name alone makes a picture model draw their signs');
  assert.equal(E.cleanMobPlan(plan({ parts: 'a yellow armband' }), kinds, 6, ask), null);
  assert.equal(E.cleanMobPlan(plan({ who: 'a brass drone' }), kinds, 6, ask), null);
  assert.equal(E.cleanMobPlan(plan({ parts: 'a long rifle' }), kinds, 6, { ...ask, age: 7 }), null);
});
