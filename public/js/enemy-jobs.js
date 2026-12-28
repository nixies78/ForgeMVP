/**
 * enemy-jobs.js - what an everyday enemy is for in a level (2026-12-28, Edward: "the simple robots that they're going to destroy on the levels").
 *
 * Each job has a plain label, and numbers for the design document to start building from. They are a place to start, not a balance. Pure data,
 * used by the pages, the document and the server.
 */
export const JOBS = {
  grunt: { label: 'Comes in numbers', health: '1 hit', speed: 'Walking pace', many: '3 to 6 at once', build: 'Walks at the player and bumps or swings. Used most, so the simplest one to make.' },
  fast: { label: 'Fast', health: '1 hit', speed: 'Faster than the player', many: '1 to 3 at once', build: 'Waits, then dashes in a straight line. A short pause before the dash, so players can get out of the way.' },
  tough: { label: 'Tough and slow', health: '4 to 5 hits', speed: 'Half walking pace', many: '1 at a time', build: 'Pushes on and takes hits. Same skeleton as the first one, scaled up, with a heavier walk.' },
  shooter: { label: 'Attacks from far away', health: '2 hits', speed: 'Slow, keeps its distance', many: '1 to 2 at once', build: 'Stops, aims for about a second, fires one slow shot players can see and step around.' },
  flyer: { label: 'Flies', health: '1 hit', speed: 'Walking pace, over gaps', many: '2 to 4 at once', build: 'Bobs along a path or swoops down. No legs to animate, so it is cheap to make.' },
  blocker: { label: 'Guards a spot', health: '3 hits', speed: 'Hardly moves', many: '1 per doorway', build: 'Stands in the way and turns to face the player. Open from behind or above.' },
  sneak: { label: 'Hides, then jumps out', health: '1 hit', speed: 'Still, then sudden', many: '1 or 2 a room', build: 'Looks like part of the room until the player is near. Give it one small sign: a blink, a twitch, a sound.' },
  burst: { label: 'Blows up or splits', health: '1 hit', speed: 'Walking pace', many: '2 to 3 at once', build: 'Runs in, flashes for a second, then bursts. The flash is the warning.' }
};
export const jobOf = (id) => (typeof id === 'string' && Object.hasOwn(JOBS, id) ? JOBS[id] : null);
