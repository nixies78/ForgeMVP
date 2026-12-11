# Architecture review: six models on Forge's engine-neutral game architecture (2026-12-10)

The model under review is `public/data/architecture/core.json` v0.1.0 (map: `public/architecture.html`).
Every reviewer got the same brief (`brief-sent.txt`): the full model as text, the Forge context, and six
questions (verdict, top five problems, missing genres, fixed vs expandable, fit with Unreal's Gameplay
Ability System and ECS, runtime risks). The answers are kept as they came back, one file per model. They
are AI opinions, not facts; where they name engine features, check before relying on them.

| Model | Vendor | File |
|---|---|---|
| Claude Opus 5.5 | Anthropic | claude-opus-5-5.txt |
| GPT-6 Astra | OpenAI | gpt-6-astra.txt |
| Gemini 4 Hydrogen | Google | gemini-4-hydrogen.txt |
| Gemini 4 Carbon | Google | gemini-4-carbon.txt |
| Kimi K3 | Moonshot | kimi-k3.txt |
| Nemotron 3.5 Super (thinking) | NVIDIA | nemotron-3-5-super.txt |

(Grok and DeepSeek were tried through OpenRouter on GenMedia; that route returned an error, so a second
Google model took the sixth place.)

## Where they agree (every reviewer that answered)

1. **The backbone is right; the catalogue is not.** Layers, one owner per piece of data, content as rows,
   presentation that only listens, and engine-only ports all match shipped practice. What sits on top is a
   fixed list of about ten genres' worth of systems, not a general model.
2. **No entities.** "owner: player or thing" is not an identity. Nothing can be two things at once (a chest
   you can break and open, a merchant you can kill, a turret you buy and repair). Fix: a core Entities
   registry (EntityId), and every system's state becomes a component table keyed by EntityId. Content rows
   become archetypes listing components and starting values.
3. **Rule 2 is broken by the model itself.** Combat, hazards and AI call Damageable directly; flow calls
   Reset on everyone. There is also nowhere for armour, shields, friendly fire, crits or invulnerability to
   change damage. Fix: two channels - **commands** (requests to the one owner, which checks them:
   ApplyEffect, Purchase, Interact) and **events** (past-tense facts on the bus). Damage becomes "apply an
   effect", run through a modifier pipeline by the owner.
4. **Health, ammo, money, buffs are one pattern, not separate systems.** Adopt GAS's ideas engine-neutrally:
   **attributes** (health, shield, stamina, ammo, speed, currency...), **effects** that change them
   (instant, duration, periodic, stacking), **tags** (hierarchical labels: Damage.Fire, State.Stunned,
   Team.Red), **abilities** (an action with cost, cooldown, requirements: attack, cast, use item, interact)
   and **cues** (cosmetic reactions, which audio/feedback already are). Inventory and the shop's
   transactions stay their own systems.
5. **Multiplayer is not a feature flag.** It needs an authority model: gameplay runs on the server, clients
   send intents, every piece of data and event is marked server-only / replicated / cosmetic, and combat
   and movement need prediction. Timers should store an end time, not count down every frame.
6. **The bus needs an order.** One elimination fires several events; Win can check before Scoring has
   counted, or a reset can happen mid-dispatch. Fix: queued events flushed in fixed phases each tick
   (input, abilities/effects, AI, triggers, scoring/objectives, win/flow, save/presentation), events
   tagged with a round number so stale ones are dropped, and a teardown phase.
7. **Lifetimes are hard-coded.** An RPG would lose its inventory every round. Lifetime (round / match /
   session / saved) should be a per-game setting on each component, and Save should store whatever is
   marked persistent, with a migration step for every save version.
8. **Content rows are too narrow.** ItemDef is a weapon row; EnemyDef.behaviour is a closed list;
   ObjectiveDef counts any event by name ("collect 5 keys" counts any 5 pickups). Fix: every row gets tags,
   an attribute map and effects; behaviour points at a behaviour asset; objectives become condition graphs
   (event + filter + count + prerequisites + next).
9. **Missing everywhere:** an overlap/trigger event from the World port (pickups, hazards and "reach the
   exit" all need it, and it is what replaces UEFN devices), movement and camera, a simulation tick that can
   also run in turns, and per-system random streams.
10. **The fix for "any game" is modules, not a bigger list.** Each module declares its systems, the
    components it owns, the events and commands it uses, its content tables, the strategies it adds, the
    ports it needs and its dependencies. Feature flags become a module list; game types become module
    presets; the existing checks run over the manifests.

## Set in stone vs expandable (consensus)

**Fixed core** (never changes per game): director and lifecycle (with scoped reset and teardown), flow as a
phase machine whose phases are data, clock (simulation ticks, real time, turns), bus with commands and
phased events, entities, attributes / effects / tags / abilities / cues, content registry with schema
versions, typed rules, random streams, players, authority contract, save and migrations, the port
interfaces, and the rules plus checks.

**Expandable** (modules): every gameplay system in today's model (combat, AI, economy, objectives,
inventory, levels, teams, scoring, win) plus new ones (racing and checkpoints, vehicles, building and
placement, crafting and production, waves, dialogue and quests, perception and stealth, turns and cards,
procedural generation), content schemas, strategies (score, win, team, spawn, damage calculation, AI
behaviours), flow phase graphs and UI screens.

## Where they disagree or add something

- GPT-6 Astra is the hardest: it says "any game" and full engine portability are false promises, and that
  ports need **capability negotiation** (Forge should refuse a design the target engine cannot do, not
  pretend). It also wants a transaction coordinator for operations that touch two owners (purchase = take
  money + give item, both or neither).
- Kimi K3: events should carry a round/epoch id; a teardown phase despawns silently; Wallet should be a
  map of currencies.
- Gemini 4 Hydrogen: hundreds of entities (tower-defence creeps, bullets) must not go through the bus;
  those systems iterate component arrays directly (where UE would use Mass).
- Claude Opus 5.5: strategies need read-only snapshot views so a rule can never write; debounce saves.
- Gemini 4 Carbon found concrete bugs in the wiring that the checks did not catch: Save loads a profile but
  announces nothing, so a loaded save never reaches Economy or Progression; a tycoon (economy, progression,
  items) has no way to earn money (income only comes from EntityDestroyed and ObjectiveCompleted, both off);
  Inventory can never lose an item (no consume, no spending a key, Interaction does not read Inventory);
  Health cannot heal; Hazards own a "next change" time but nothing ticks them; Menus cannot send "ready" or
  "pick a team". It also proposes one canonical tagged event, GameplayEvent(instigator, target, verb tag,
  cue tag, magnitude, context tags), so Objectives, Scoring and Audio can react to new modules through table
  rows without editing the core. It is the harshest on the design ("a mirror of UEFN round-based devices").
- Gemini 4 Carbon and Nemotron: input must not be read by gameplay systems. Controllers turn input into
  intents (AttackIntent, InteractIntent, ReadyCommand) that cross the client-to-server boundary.
- Nemotron adds an explicit Input system (action mapping, tap vs hold, buffering) and a Space system
  (transforms, overlaps, raycasts, navigation queries) in the core, and splits the save into a persistent
  player profile and a per-match session save.
- Opus and Kimi say keep the design model "macro-ECS" (systems over component tables) and let the UE port
  map crowds to Mass; nobody recommends full archetype-chunk ECS in the design model.

## Fit with Unreal's Gameplay Ability System (my mapping, agreed by the reviewers)

| Forge today | GAS | Verdict |
|---|---|---|
| health, HealthState, Damageable | Health attribute; damage is a GameplayEffect with an execution calculation | Replace with attributes + effects |
| hazards | Periodic GameplayEffect applied on overlap | Becomes an effect source |
| pickups / power-ups | GameplayEffect (duration buff) + tag grant | Becomes an effect source; buffs were missing entirely |
| combat (weapon rows) | GameplayAbility + effect specs; AbilityTasks for wind-ups and waits | Replace with abilities |
| economy Wallet | Attribute for the balance; transactions stay outside GAS | Keep economy as the transaction owner |
| inventory | No GAS equivalent | Keep as its own module |
| audio, feedback | GameplayCues | Already the right idea; add start/stop cues, not just one-shots |
| bus events | GameplayEvents (tag + payload) | Close; GAS routes per actor |
| ItemDef.kind, AgentState.state, invulnerable, stunned | GameplayTags | Replace enums with tags |
| flow, scoring, win, teams, spawning, levels, save, AI | Outside GAS in Unreal too (GameMode/GameState, StateTree) | Keep as modules |
| prediction | Prediction keys | Missing: part of the authority contract |

GAS is Unreal C++: the UE port can map these concepts one to one onto real GAS; the UEFN port would need a
small Verse implementation of the same concepts.
