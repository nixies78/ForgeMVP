/**
 * User-facing copy that is not domain data.
 *
 * v1 kept the walkthrough bodies and the screen wording as English strings inside its render
 * functions, which made them invisible to anyone maintaining the content and left no path for a
 * second language. Everything a user reads lives here or in the JSON data file, never in a screen.
 *
 * The walkthrough copy is carried over from v1 because the handoff flags it as good copy — see
 * UEFN_GUIDE_V2_HANDOFF.md § 2.2 ("Step bodies (carry these over — they are good copy)").
 */

/* ---------------------------------- home screen ---------------------------------- */

/**
 * The three design modes, Chat with AI first (2026-12-10: the owner's pick for the best experience). `guided` is the real flow; the other two are honest placeholders —
 * the brief's rule is "a visible dead end is worse than no panel", so each says what it will do
 * and that it is not built yet rather than pretending to work.
 */
export const DESIGN_MODES = [
  {
    id: 'ai_chat',
    label: 'Chat with AI',
    action: 'Start chatting',
    description:
      'Describe your idea in your own words. The AI asks a few questions and turns the conversation into your design document.',
    status: 'live',
    href: 'design-chat.html'
  },
  {
    id: 'randomise',
    label: 'Randomise',
    action: 'Spin the wheel',
    description:
      'Not sure what to make? Spin the reels for a setting, a game type and a tone, hold the parts you like, and turn the result into a design document.',
    status: 'live',
    /** A page of its own: it hands its result back to the guide's later screens. */
    href: 'randomise.html'
  },
  {
    id: 'guided',
    label: 'Answer Questions',
    action: 'Start questions',
    description:
      "Work through a short set of questions about the game you want. We'll narrow it down to an exact game type and build you a step-by-step plan.",
    status: 'live'
  }
];

/** What a placeholder screen says. Honest about status, specific about the intent. */
export const PLACEHOLDER_NOTES = {
  randomise: [
    'The idea: pick a game type, a twist and a brand at random, then take the same question flow as the guided mode.',
    'It needs a twist library and a rule for which twists suit which game types — neither exists yet, so spinning a wheel today would only produce something arbitrary.'
  ],
  ai_chat: [
    'The idea: describe the game in your own words, answer a few follow-ups, and have the conversation resolved into the same plan the guided mode produces.',
    'The resolution engine it would feed is already built — this screen is the missing conversation layer.'
  ]
};

/* -------------------------------- experience screen -------------------------------- */

/**
 * Four levels, asked fresh every session and never saved with the game (as v1 did).
 *
 * v1 promised "advanced topics" to three of these four and delivered them to nobody. Rather than
 * keep a promise the content does not back, the wording now describes what actually changes, and
 * the screen says so plainly. See UEFN_GUIDE_V2_HANDFOFF § Part 9, item 8.
 */
export const EXPERIENCE_LEVELS = [
  {
    id: 'beginner',
    label: 'Complete beginner',
    description: 'Explain everything, step by step.',
    effect: 'Adds a Basic Navigation step to your walkthrough.'
  },
  {
    id: 'some',
    label: 'Some experience',
    description: "Don't give me the basics — I've done this before.",
    effect: 'Skips the Basic Navigation step.'
  },
  {
    id: 'experienced',
    label: 'Experienced',
    description: 'Skip the tour, get to the plan.',
    effect: 'Skips the Basic Navigation step.'
  },
  {
    id: 'expert',
    label: 'Expert',
    description: 'Just here for the plan.',
    effect: 'Skips the Basic Navigation step.'
  }
];

/* One short line, where a paragraph used to be: the owner asked for a simpler screen. The fact it keeps is the one
 * that matters - only the beginner level changes anything - since the advanced material is still not written. */
export const EXPERIENCE_HONESTY_NOTE = 'For now only Complete beginner changes the walkthrough; the other levels take the same, shorter route.';

/** The screen's subtitle: why it is asked, and that it is asked every time and never saved with the game. */
export const EXPERIENCE_SUBTITLE = 'Sets how much hand-holding the walkthrough starts with. Asked every time, never saved with the game.';

/* ---------------------------------- walkthrough ---------------------------------- */

/**
 * The five build steps. `lesson` names the Course lesson (public/data/course.json, the one list of videos) whose video
 * shows on the step, or null for "Video coming soon". `basic_nav` is filtered out unless the level is `beginner`, and
 * `brand` / `layoutTip` are filled in from the user's own answers when the step body is rendered.
 */
export const WALKTHROUGH_STEPS = [
  {
    id: 'create_project',
    title: 'Create Your Project',
    lesson: 'project-setup',
    body: [
      'Open UEFN from the Epic Games Launcher, or choose "Launch UEFN" from the Creative options in Fortnite.',
      'Pick New Project in the Project Browser.',
      'Name it after the idea you just designed, so it stays findable in three weeks.'
    ]
  },
  {
    id: 'basic_nav',
    title: 'Basic Navigation',
    lesson: 'basic-navigation',
    body: [
      'Fly the camera with WASD, hold the right mouse button to look around, and scroll or use Q and E to change fly speed.',
      'The Outliner, top right, lists every object and device in your island.',
      'The Details panel, bottom right, shows every setting for whatever is selected — this is where devices get configured later.',
      'The Content Browser along the bottom is where devices, props and assets are found.',
      'Left-click to select something, then use the Move, Rotate and Scale gizmos with W, E and R.'
    ],
    tip: 'Spend a few minutes just flying around and clicking on things in a blank project — muscle memory here will make every later step faster.'
  },
  {
    id: 'block_out',
    title: 'Block Out Your Island',
    lesson: 'basic-actor-manipulation',
    body: [
      'Rough out the physical layout with basic shapes before placing any devices.',
      "Don't worry about how it looks yet — this pass is about where things go and how players move between them."
    ]
  },
  {
    id: 'core_devices',
    title: 'Add Your Core Game Loop Devices',
    lesson: 'player-spawner',
    body: [
      'Add the devices from your plan below, then open each one and set the options listed under it.',
      'Configure them in the order shown: the game-loop devices first, because the devices under them depend on those choices.'
    ]
  },
  {
    id: 'look_good',
    title: 'Make It Look Good',
    lesson: null,
    body: [
      'Add the atmosphere and polish devices listed below — they change how the island feels without changing how it plays.',
      'Wherever a device has an asset picker, reach for your brand template first.'
    ]
  }
];

/**
 * The build steps' tips, from "How do you want to program the game logic?" and "How do you want to create the assets?"
 * (design record logicBy and assetsBy, 2026-12-06). Kept short and phrased as options: what the UEFN MCP can do
 * depends on the setup the creator installed, so nothing here promises a feature. Devices, Verse, and Fortnite's own
 * assets get no tips at all.
 */
const MCP_SETUP = 'Using the UEFN MCP? Set it up and connect your AI assistant before you start, so it can work in this project.';
const MCP_DEVICES =
  'You can ask your AI assistant, through the UEFN MCP, to add the devices on this list and set their options. Open each one afterwards and check it matches the plan.';
const ART_TIP =
  'Using AI for art? Describe the look, colours and setting from your design document in the prompt, and check you are allowed to use what it makes.';
const CHECK_TIP = 'Play-test after every change AI makes: an assistant can get a setting wrong without saying so.';

const BOUGHT_TIP = 'Bought or imported assets? Check the licence allows use in a Fortnite island before you build with them.';

export const LOGIC_TIPS = {
  devices: {},
  verse: {},
  mcp: { create_project: [MCP_SETUP], core_devices: [MCP_DEVICES] },
  ai: { create_project: [MCP_SETUP], core_devices: [MCP_DEVICES, CHECK_TIP] },
  mix: { create_project: [MCP_SETUP], core_devices: [MCP_DEVICES, CHECK_TIP] }
};

export const ASSET_TIPS = {
  fortnite: {},
  bought: { look_good: [BOUGHT_TIP] },
  'fortnite-plus': { look_good: [BOUGHT_TIP] },
  ai: { look_good: [ART_TIP] },
  'mix-ai': { look_good: [ART_TIP] }
};

export function aiTipsFor(logicBy, assetsBy, stepId) {
  return [...((LOGIC_TIPS[logicBy] || {})[stepId] || []), ...((ASSET_TIPS[assetsBy] || {})[stepId] || [])];
}

export const WALKTHROUGH_BRAND_LINE = {
  branded: (brandLabel) =>
    `Choose the ${brandLabel} brand template from the template picker so your project starts with its themed assets already loaded.`,
  original: 'Choose a blank/default Fortnite template — no brand template needed for an original game.'
};

/* ------------------------------------ generic UI ------------------------------------ */

export const UI = {
  appName: 'UEFN Game Guide',
  skipToContent: 'Skip to content',
  back: 'Back',
  changeGameType: 'Change game type',
  changeCategory: 'Change category',
  accept: "I'm okay with this",
  startBuilding: 'Start Building',
  next: 'Next',
  finish: 'Finish & back to my games',
  editGameType: 'Edit game type',
  savedGamesTitle: 'Your games',
  noSavedGames: 'Nothing saved yet. Finish a design and it will appear here.',
  savePrompt: 'Project name',
  savePlaceholder: 'e.g. Mosslight',
  save: 'Save',
  /* The share control's own words. It is an icon button beside the name field, so "Share" is what it
   * is called and the tooltip says what it does — the old label was a sentence, "Copy a link to this
   * plan", which wrapped to two lines in the rail and named the mechanism rather than the outcome. */
  share: 'Share',
  shareTitle: 'Copy a link to this plan',
  rename: 'Rename',
  remove: 'Delete',
  /* ------------------------------ the summary's pitch ------------------------------
   * The line of facts under the game's own one-liner in the redesigned summary. `underneath` is the
   * randomiser's own phrase, kept so the two pages read as the same product rather than as two takes
   * on the same idea. */
  underneath: 'Underneath, that means:',

  /* The receipt for Save and for Share. Both are short on purpose: they appear beside the button that
   * was pressed and take themselves away after a couple of seconds, so they are read in passing and a
   * sentence would be gone before it was finished. "Saved as \"Mosslight\". It will be on the home
   * screen next time." was the old Save message and said three things, two of which the button, the
   * field above it and the home screen already say. */
  savedFlash: 'Project name saved',
  copiedFlash: 'Copied to clipboard',

  /* ------------------------------ the layout comparison bar ------------------------------
   * A temporary bar across the very top of the summary screen, for comparing the two designs on the
   * real page. It wears a colour from outside the palette and says what it is, so it can never be
   * mistaken for part of the product — and it carries the explanation itself, which is why switching
   * lays out no notice of its own. */
  compareLabel: 'Layout comparison',
  compareClassic: 'Classic',
  compareNew: 'New',
  /* One line, so the bar is never taller than the header it covers. The long version of this sentence
   * was a notice inside the page, where it had room; here it is a strip at the top of the window. */
  compareNote: 'Temporary — nothing else in the guide changes, and nothing you have saved is affected.',
  compareHide: 'Roll this bar up',
  compareTab: 'Layout',
  compareOpenTitle: 'Open the layout comparison',

  guidedInstead: 'Answer questions instead',
  visibleWithDevModeOff: 'Only researched game types are shown. Turn on dev mode to see all 97.',
  baselineOnly:
    'Baseline only — this game type has not been researched yet, so you get the category essentials rather than a tailored device list.',
  questionCount: (n, total) => `Question ${n} of ${total}`,
  allAnswered: 'All questions answered'
};

/**
 * While the owner is testing, a game type whose content is not built yet (the spanner on "Which one exactly?")
 * can still be picked by everyone, not only in dev mode. Set this to false before real users get the guide: the
 * unbuilt ones then stay listed, with their spanner, but cannot be picked outside dev mode.
 */
export const ALLOW_UNBUILT_TYPES = true;
