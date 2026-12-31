/**
 * enemy-jobs.js - what an everyday enemy is for in a level (2026-12-28, Edward: "the simple robots that they're going to destroy on the levels").
 *
 * Each job has a plain label, and numbers for the design document to start building from. They are a place to start, not a balance. Pure data,
 * used by the pages, the document and the server.
 */
export const JOBS = {
  grunt: { label: 'Comes in numbers', health: '1 hit', speed: 'Walking pace', many: '3 to 6 at once', build: 'Walks at the player and bumps or swings. Used most, so get this one working first.' },
  fast: { label: 'Fast', health: '1 hit', speed: 'Faster than the player', many: '1 to 3 at once', build: 'Waits, then dashes in a straight line. A short pause before the dash, so players can get out of the way.' },
  tough: { label: 'Tough and slow', health: '4 to 5 hits', speed: 'Half walking pace', many: '1 at a time', build: 'Pushes on and takes hits. Bigger than the others, with a heavier walk.' },
  shooter: { label: 'Attacks from far away', health: '2 hits', speed: 'Slow, keeps its distance', many: '1 to 2 at once', build: 'Stops, aims for about a second, fires one slow shot players can see and step around.' },
  flyer: { label: 'Flies', health: '1 hit', speed: 'Walking pace, over gaps', many: '2 to 4 at once', build: 'Bobs along a path or swoops down. It needs no walk, only a hover and a dive.' },
  blocker: { label: 'Guards a spot', health: '3 hits', speed: 'Hardly moves', many: '1 per doorway', build: 'Stands in the way and turns to face the player. Open from behind or above.' },
  sneak: { label: 'Hides, then jumps out', health: '1 hit', speed: 'Still, then sudden', many: '1 or 2 a room', build: 'Looks like part of the room until the player is near. Give it one small sign: a blink, a twitch, a sound.' },
  burst: { label: 'Blows up or splits', health: '1 hit', speed: 'Walking pace', many: '2 to 3 at once', build: 'Runs in, flashes for a second, then bursts. The flash is the warning.' }
};
export const jobOf = (id) => (typeof id === 'string' && Object.hasOwn(JOBS, id) ? JOBS[id] : null);

/**
 * The same jobs where you fight one battle at a time (2026-12-31, the owner: "in something like Slay the Spire, we have sort of fight one battle after
 * another"). They stand opposite and take their turn, so there is no speed, no doorway and nothing to walk round.
 *   does   what a ready-made one does in play, in place of its words for a world it moves in
 */
export const TURN_JOBS = {
  grunt: { does: 'Hits you a little on every turn', health: '2 to 3 hits', acts: 'Every turn', many: '1 to 3 in a battle', build: 'Attack, attack, guard, then again from the start. Used most, so get this one working first.' },
  fast: { does: 'Hits twice in one turn', health: '1 to 2 hits', acts: 'Every turn, two small hits', many: '1 to 3 in a battle', build: 'Two small hits, then a turn of rest. Weak, so beating it first is a real choice.' },
  tough: { does: 'Guards, then hits very hard', health: '6 to 8 hits', acts: 'One big hit every third turn', many: '1 at a time', build: 'Guards, gets ready, then hits hard. Show that it is getting ready, so players can guard in time.' },
  shooter: { does: 'Hits harder the longer you leave it', health: '2 hits', acts: 'Every turn, a bit stronger each time', many: '1 or 2, behind others', build: 'Each attack is stronger than the last. It makes players choose who to beat first.' },
  flyer: { does: 'Dodges your first hit each turn', health: '2 hits', acts: 'Every turn', many: '1 or 2 in a battle', build: 'The first hit on it each turn misses. Players need two small hits, not one big one.' },
  blocker: { does: 'Protects the others until it is beaten', health: '4 hits', acts: 'Guards the others, seldom attacks', many: '1 beside others', build: 'Takes the hits meant for the ones beside it. Beat it first, or find a way past it.' },
  sneak: { does: 'Weakens you before it attacks', health: '2 hits', acts: 'A trick first, then attacks', many: '1 in a battle', build: 'First makes the player weaker for two turns, then attacks. The trick is shown before it lands.' },
  burst: { does: 'Blows up after three turns', health: '3 hits', acts: 'Counts down, then one big hit', many: '1 or 2 in a battle', build: 'Counts down three turns where players can see it, then blows up. Beat it before that.' }
};
/** Its job's numbers and behaviour for this game. */
export const jobFor = (id, battles) => (jobOf(id) ? { ...JOBS[id], ...(battles ? TURN_JOBS[id] : {}) } : null);
/** What it does. A ready-made kind (`kind`) is written for a world it moves in, so in a game of battles its job says it; their own words stay. */
export const doesOf = (x, battles) => (battles && x.kind && jobOf(x.job) ? TURN_JOBS[x.job].does : x.does || '');
