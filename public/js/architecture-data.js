/**
 * architecture-data.js - the catalogue behind the design document's Architecture section (2026-12-08).
 *
 * How a game is put together, in terms that hold in any engine: the ground rules (the patterns), the systems a game
 * can be made of, the events they announce to each other, the game flows (state machines) and the content that is
 * kept as data. public/js/architecture.js picks from it for one design; the build plan turns the result into steps
 * for one engine.
 *
 * THE RULE: nothing in this file names an engine, a product or an engine's own building blocks. Engine names belong
 * only to the build steps. tests/architecture.test.mjs fails if one creeps in.
 */

/** The ground rules every game follows, each with the pattern it is. Shown in this order. */
export const PRINCIPLES = [
  {
    id: 'director',
    title: 'One director owns the game (singleton)',
    line: 'Exactly one Game director decides what state the game is in and who has won. There is one of it per game, placed once, never a global that anything can change. Everything else asks it or hears from it.'
  },
  {
    id: 'one-owner',
    title: 'Every piece of data has one owner',
    line: 'Scores live only in Scoring, lives only in Lives, money only in Economy. Other systems read them or ask for a change; they never keep their own copy.'
  },
  {
    id: 'events',
    title: 'Systems talk through events (observer)',
    line: 'A system announces what happened, such as PlayerEliminated, and does not call the systems that care. A new feature listens to the events it needs, and the systems already built do not change.'
  },
  {
    id: 'flow',
    title: 'The game flow is a state machine',
    line: 'The game is always in one named state, and moves to the next only when a stated condition is met. No system jumps the game forward on its own.'
  },
  {
    id: 'win-rule',
    title: 'The win rule plugs in (strategy)',
    line: 'How the game is won is one rule the director asks, not checks spread through the code. Changing the win condition changes one rule.'
  },
  {
    id: 'factory',
    title: 'Things are created in one place (factory)',
    line: 'Spawning makes every player, enemy, item and pickup from its definition. Nothing else creates things directly, so limits, counts and clean-up live in one place.'
  },
  {
    id: 'pool',
    title: 'Things made often are reused (object pool)',
    line: 'Anything that appears and disappears a lot is made once and reused: hidden and reset, not destroyed and made again. It keeps the game smooth and inside its limits.'
  },
  {
    id: 'data',
    title: 'Content is data, not code (type object)',
    line: 'Enemy types, items, prices, waves and upgrades are rows in tables. Adding a new enemy is a new row, not new code, and every tuning number lives in one table.'
  },
  {
    id: 'view',
    title: 'The screen shows, it never decides',
    line: 'The HUD, sound and effects react to events and read state. They never hold rules or change scores, so the look can change without breaking the game.'
  },
  {
    id: 'input',
    title: 'Input becomes actions (command)',
    line: 'Buttons and keys turn into named actions, such as Jump or Interact, before any system sees them, so controls can be remapped and played on any controller.'
  },
  {
    id: 'referee',
    title: 'The server is the referee',
    line: "The server decides every outcome. A player's machine only sends what they pressed and shows what the server says."
  }
];

/**
 * The events systems announce. `meaning` is what it says has happened; `carries` is what it tells listeners.
 * Names are PascalCase verbs in the past tense: something that already happened, never a request.
 */
export const EVENTS = {
  GameStateChanged: { meaning: 'The game moved to a new state (for example from Countdown to In play).', carries: 'old state, new state' },
  RoundStarted: { meaning: 'A round began.', carries: 'round number' },
  RoundEnded: { meaning: 'A round finished.', carries: 'round number, round winner' },
  MatchEnded: { meaning: 'The whole game finished.', carries: 'winner, final scores' },
  WinConditionMet: { meaning: 'The win rule says someone has won, or the game is over.', carries: 'winner' },
  PlayerJoined: { meaning: 'A player arrived.', carries: 'player' },
  PlayerLeft: { meaning: 'A player left or disconnected.', carries: 'player' },
  TeamAssigned: { meaning: 'A player was put on a team.', carries: 'player, team' },
  PlayerSpawned: { meaning: 'A player appeared in the world, ready to play.', carries: 'player, place' },
  PlayerDamaged: { meaning: 'A player lost health.', carries: 'player, amount, source' },
  PlayerEliminated: { meaning: 'A player was knocked out.', carries: 'player, eliminated by' },
  PlayerRespawned: { meaning: 'A knocked-out player came back.', carries: 'player' },
  PlayerOut: { meaning: 'A player has no lives left for this round.', carries: 'player' },
  ScoreChanged: { meaning: 'A score went up or down.', carries: 'player or team, new score, reason' },
  TimerTick: { meaning: 'The clock moved on (used for countdowns on screen).', carries: 'time left' },
  TimerExpired: { meaning: 'The clock ran out.', carries: 'which timer' },
  CurrencyChanged: { meaning: "A player's money changed.", carries: 'player, currency, new amount, reason' },
  PurchaseMade: { meaning: 'A player bought something.', carries: 'player, item, price' },
  ItemCollected: { meaning: 'A player picked something up.', carries: 'player, item' },
  LoadoutChanged: { meaning: 'What a player is carrying or playing as changed.', carries: 'player, loadout' },
  UnlockGranted: { meaning: 'A player unlocked something new.', carries: 'player, unlock' },
  LevelUp: { meaning: 'A player reached a new level or upgrade.', carries: 'player, level' },
  ObjectiveCompleted: { meaning: 'A goal was done (a point taken, a puzzle solved, a task finished).', carries: 'objective, by whom' },
  CheckpointReached: { meaning: 'A player reached a checkpoint.', carries: 'player, checkpoint' },
  FinishReached: { meaning: 'A player reached the finish.', carries: 'player, time' },
  EnemySpawned: { meaning: 'An enemy appeared.', carries: 'enemy type, place' },
  EnemyDefeated: { meaning: 'An enemy was beaten.', carries: 'enemy type, by whom' },
  WaveStarted: { meaning: 'A new wave of enemies began.', carries: 'wave number' },
  WaveCleared: { meaning: 'Every enemy in a wave was beaten.', carries: 'wave number' },
  ZoneChanged: { meaning: 'The play area or a hazard zone changed.', carries: 'zone, new size or state' },
  PlayerEnteredZone: { meaning: 'A player entered an area that matters (a hazard, a capture point, a shop).', carries: 'player, zone' },
  DialogueChosen: { meaning: 'A player picked an answer in a conversation.', carries: 'player, character, choice' },
  PieceBuilt: { meaning: 'A player built or placed something.', carries: 'player, piece, place' },
  ProgressSaved: { meaning: "A player's progress was saved.", carries: 'player' },
  ProgressLoaded: { meaning: "A player's saved progress was loaded.", carries: 'player' }
};

/**
 * The systems a game can be made of. Every game has the ones marked `always`; architecture.js picks the rest from the
 * design. `owns` is the data only this system may change; `job` is its one responsibility.
 */
export const SYSTEMS = [
  {
    id: 'director', label: 'Game director', always: true,
    owns: 'The game state, the round number, the result',
    job: 'Runs the game flow: starts and ends rounds, asks the win rule, announces the result.',
    sends: ['GameStateChanged', 'RoundStarted', 'RoundEnded', 'MatchEnded'],
    hears: ['WinConditionMet', 'PlayerJoined', 'PlayerLeft', 'TimerExpired']
  },
  {
    id: 'roster', label: 'Player roster', always: true,
    owns: 'Who is in the game, and each player\'s own record',
    job: 'Tracks players arriving and leaving, and holds the per-player record other systems read.',
    sends: ['PlayerJoined', 'PlayerLeft'],
    hears: ['ProgressLoaded']
  },
  {
    id: 'win', label: 'Win rule', always: true,
    owns: 'The win condition',
    job: 'Watches for the one condition that ends the game and tells the director.',
    sends: ['WinConditionMet'],
    hears: ['ScoreChanged', 'PlayerOut', 'TimerExpired', 'ObjectiveCompleted', 'FinishReached', 'WaveCleared']
  },
  {
    id: 'spawning', label: 'Spawning', always: true,
    owns: 'Spawn points, and the pools of reusable things',
    job: 'The one place players and things are created, placed and cleared away.',
    sends: ['PlayerSpawned', 'EnemySpawned'],
    hears: ['RoundStarted', 'PlayerRespawned', 'WaveStarted', 'PlayerJoined']
  },
  {
    id: 'teams', label: 'Teams',
    owns: 'Team membership and team balance',
    job: 'Puts players on teams and keeps the teams fair.',
    sends: ['TeamAssigned'],
    hears: ['PlayerJoined', 'PlayerLeft']
  },
  {
    id: 'health', label: 'Health and damage',
    owns: 'Health and shields',
    job: 'Applies damage and healing, and says when a player is knocked out.',
    sends: ['PlayerDamaged', 'PlayerEliminated'],
    hears: ['PlayerSpawned', 'PlayerEnteredZone']
  },
  {
    id: 'lives', label: 'Lives and respawn',
    owns: 'Lives left, respawn rules and checkpoints',
    job: 'Decides whether a knocked-out player comes back, where, and when.',
    sends: ['PlayerRespawned', 'PlayerOut'],
    hears: ['PlayerEliminated', 'CheckpointReached', 'RoundStarted']
  },
  {
    id: 'scoring', label: 'Scoring',
    owns: 'Scores for players and teams',
    job: 'Turns what happens into points, and keeps the scoreboard.',
    sends: ['ScoreChanged'],
    hears: ['PlayerEliminated', 'ObjectiveCompleted', 'FinishReached', 'EnemyDefeated', 'ItemCollected', 'RoundStarted']
  },
  {
    id: 'clock', label: 'Clock',
    owns: 'Round, match and countdown timers',
    job: 'Runs every timer in the game and says when one runs out.',
    sends: ['TimerTick', 'TimerExpired'],
    hears: ['GameStateChanged', 'RoundStarted']
  },
  {
    id: 'objectives', label: 'Objectives',
    owns: 'Goals, checkpoints, the finish and their progress',
    job: 'Knows what has to be done, in what order, and says when each part is done.',
    sends: ['ObjectiveCompleted', 'CheckpointReached', 'FinishReached'],
    hears: ['PlayerEnteredZone', 'ItemCollected', 'EnemyDefeated', 'DialogueChosen', 'RoundStarted']
  },
  {
    id: 'economy', label: 'Economy',
    owns: 'Currencies, prices and rewards',
    job: 'Pays players for what they do and charges them for what they buy.',
    sends: ['CurrencyChanged', 'PurchaseMade'],
    hears: ['EnemyDefeated', 'ObjectiveCompleted', 'ItemCollected', 'PieceBuilt', 'ProgressLoaded']
  },
  {
    id: 'inventory', label: 'Inventory and loadout',
    owns: 'What each player carries, and the classes or loadouts on offer',
    job: 'Gives, swaps and takes away items and loadouts.',
    sends: ['ItemCollected', 'LoadoutChanged'],
    hears: ['PlayerSpawned', 'PurchaseMade', 'RoundStarted', 'UnlockGranted']
  },
  {
    id: 'progression', label: 'Progression',
    owns: 'Levels, upgrades and unlocks',
    job: 'Decides what a player has earned the right to have or reach next.',
    sends: ['UnlockGranted', 'LevelUp'],
    hears: ['CurrencyChanged', 'ObjectiveCompleted', 'ScoreChanged', 'ProgressLoaded']
  },
  {
    id: 'opposition', label: 'Opposition',
    owns: 'Enemy types, their behaviour and the waves',
    job: 'Decides which enemies appear, when, and how they act.',
    sends: ['WaveStarted', 'WaveCleared', 'EnemyDefeated'],
    hears: ['RoundStarted', 'EnemySpawned', 'GameStateChanged']
  },
  {
    id: 'characters', label: 'Characters and dialogue',
    owns: 'Non-player characters and their conversations',
    job: 'Runs the characters players talk to and what their answers lead to.',
    sends: ['DialogueChosen'],
    hears: ['ObjectiveCompleted', 'PlayerEnteredZone']
  },
  {
    id: 'zones', label: 'Play area and hazards',
    owns: 'The edges of the play area, shrinking zones and hazard areas',
    job: 'Says where players may be, and what happens when they enter an area that matters.',
    sends: ['ZoneChanged', 'PlayerEnteredZone'],
    hears: ['RoundStarted', 'TimerExpired']
  },
  {
    id: 'movement', label: 'Movement and vehicles',
    owns: 'Movement abilities, launch pads, rails and vehicles',
    job: 'Gives players the ways to move around beyond walking: vehicles, boosts, rails.',
    sends: [],
    hears: ['RoundStarted', 'PlayerSpawned']
  },
  {
    id: 'building', label: 'Building and placement',
    owns: 'What players have built or placed, and where',
    job: 'Checks where a piece may go, places it, and remembers it.',
    sends: ['PieceBuilt'],
    hears: ['PurchaseMade', 'ProgressLoaded']
  },
  {
    id: 'saving', label: 'Saving',
    owns: 'What is kept between visits',
    job: 'Loads a player\'s progress when they arrive and saves it when it changes and when they leave.',
    sends: ['ProgressLoaded', 'ProgressSaved'],
    hears: ['PlayerJoined', 'PlayerLeft', 'CurrencyChanged', 'UnlockGranted', 'LevelUp', 'PieceBuilt']
  },
  {
    id: 'feedback', label: 'Feedback', always: true,
    owns: 'Nothing about the rules',
    job: 'Shows and plays what happened: HUD, messages, sound and effects. Reads state, never changes it.',
    sends: [],
    hears: ['GameStateChanged', 'ScoreChanged', 'TimerTick', 'TeamAssigned', 'PlayerDamaged', 'PlayerEliminated', 'RoundEnded', 'MatchEnded', 'CurrencyChanged', 'LoadoutChanged', 'UnlockGranted', 'ObjectiveCompleted', 'WaveStarted', 'ZoneChanged', 'ProgressSaved']
  },
  {
    id: 'input', label: 'Input', always: true,
    owns: 'The map from buttons to actions',
    job: 'Turns what a player presses into named actions for the other systems.',
    sends: [],
    hears: []
  }
];

/**
 * The game flows: each is a state machine. `states` in order, each with what happens there; `moves` are the
 * transitions, each with the condition that triggers it.
 */
export const FLOWS = {
  rounds: {
    label: 'Rounds',
    blurb: 'Several rounds make one game; scores or round wins decide it.',
    states: [
      ['Lobby', 'Players gather and are put on teams.'],
      ['Countdown', 'Everyone is placed; a short countdown runs.'],
      ['Round in play', 'The round is played until the win rule or the clock ends it.'],
      ['Round over', 'The round result is shown and the world is reset for the next round.'],
      ['Game over', 'The overall winner is shown, then everyone goes back to the lobby.']
    ],
    moves: [
      ['Lobby', 'Countdown', 'Enough players are in, or the host starts.'],
      ['Countdown', 'Round in play', 'The countdown finishes.'],
      ['Round in play', 'Round over', 'The win rule is met for this round, or the round timer runs out.'],
      ['Round over', 'Countdown', 'There are rounds left and nobody has won the game yet.'],
      ['Round over', 'Game over', 'The last round is done, or someone has won the game.'],
      ['Game over', 'Lobby', 'The results screen has been shown.']
    ]
  },
  match: {
    label: 'One match',
    blurb: 'One match from start to finish, then back to the lobby.',
    states: [
      ['Lobby', 'Players gather and are put on teams.'],
      ['Countdown', 'Everyone is placed; a short countdown runs.'],
      ['In play', 'The match is played until the win rule or the clock ends it.'],
      ['Game over', 'The winner is shown, then everyone goes back to the lobby.']
    ],
    moves: [
      ['Lobby', 'Countdown', 'Enough players are in, or the host starts.'],
      ['Countdown', 'In play', 'The countdown finishes.'],
      ['In play', 'Game over', 'The win rule is met, or the match timer runs out.'],
      ['Game over', 'Lobby', 'The results screen has been shown.']
    ]
  },
  run: {
    label: 'Runs',
    blurb: 'Each player makes their own runs from a start line; one state machine per player, not one for the game.',
    states: [
      ['At the start', 'The player waits at the start line, ready to go.'],
      ['Running', 'The player is on the course; checkpoints save their place.'],
      ['Finished', 'The player reached the finish; their time or score is recorded.'],
      ['Failed', 'The player fell, ran out of time or lives.']
    ],
    moves: [
      ['At the start', 'Running', 'The player crosses the start line or presses start.'],
      ['Running', 'Finished', 'The player reaches the finish.'],
      ['Running', 'Failed', 'The player fails and has no checkpoint to go back to.'],
      ['Running', 'Running', 'The player fails but has a checkpoint: they go back to it.'],
      ['Finished', 'At the start', 'The player chooses to go again.'],
      ['Failed', 'At the start', 'The player tries again.']
    ]
  },
  chapters: {
    label: 'Chapters',
    blurb: 'The game moves through chapters or levels in order, saving at each one.',
    states: [
      ['Start', 'The players arrive; saved progress is loaded.'],
      ['Chapter in play', 'The players work through the current chapter\'s goals.'],
      ['Chapter done', 'The chapter is complete; progress is saved and the next chapter opens.'],
      ['Ending', 'The last chapter is done; the ending plays.']
    ],
    moves: [
      ['Start', 'Chapter in play', 'Progress is loaded (or a new game starts at chapter one).'],
      ['Chapter in play', 'Chapter done', 'Every goal in the chapter is complete.'],
      ['Chapter in play', 'Chapter in play', 'The players fail: they go back to the last checkpoint in the chapter.'],
      ['Chapter done', 'Chapter in play', 'There is another chapter.'],
      ['Chapter done', 'Ending', 'That was the last chapter.']
    ]
  },
  ongoing: {
    label: 'Ongoing',
    blurb: 'No end: players drop in, play as long as they like, and their progress waits for them.',
    states: [
      ['Arriving', 'The player joins; their saved progress is loaded.'],
      ['Playing', 'The player plays with no end; goals come and go.'],
      ['Leaving', 'The player leaves; their progress is saved.']
    ],
    moves: [
      ['Arriving', 'Playing', 'Their progress is loaded, or a new player starts fresh.'],
      ['Playing', 'Leaving', 'The player leaves or disconnects.']
    ]
  }
};

/**
 * Content kept as data, by the system that owns it: the tables a builder fills in instead of writing code.
 * `always` tables are in every game.
 */
export const DATA_TABLES = [
  { system: 'always', title: 'Tuning', line: 'Every number someone will want to balance, in one table: round length, respawn time, score to win, starting money, damage.' },
  { system: 'director', title: 'Game rules', line: 'The settings the game flow reads: number of rounds, countdown length, how many players start a game.' },
  { system: 'opposition', title: 'Enemy types', line: 'One row per enemy: health, speed, damage, how it behaves, what beating it gives.' },
  { system: 'opposition', title: 'Waves', line: 'One row per wave: which enemies, how many, how fast they come, the pause before the next.', when: 'waves' },
  { system: 'inventory', title: 'Items and loadouts', line: 'One row per item, weapon or class: its stats, its rarity, where it can be found or bought.' },
  { system: 'economy', title: 'Prices and rewards', line: 'What everything costs and what every action pays, in each currency.' },
  { system: 'progression', title: 'Upgrades and unlocks', line: 'The order things unlock in, what each one needs, and what it gives.' },
  { system: 'objectives', title: 'Objectives', line: 'The goals or checkpoints in order, what completes each, and what it unlocks.' },
  { system: 'building', title: 'Buildable pieces', line: 'One row per piece: its cost, its size, where it may be placed.' },
  { system: 'characters', title: 'Dialogue', line: 'Each conversation as data: lines, choices and what each choice leads to.' },
  { system: 'scoring', title: 'Points', line: 'What each action is worth in points.' }
];

/** How each source of a decision is shown in the document. */
export const SOURCE_LABELS = {
  answer: 'From your answers',
  type: 'From the game type',
  guess: 'Best guess'
};
