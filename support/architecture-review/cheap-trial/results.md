# Cheap-model trial: results

Run on 13 December 2026. Four games already laid out by Claude (Opus) on model v1.2 were laid out again by two
cheap models, judged by Claude Opus, and compared with the frontier layout. Nothing in `public/` was touched;
every trial file is in this folder.

## Short answer

- **Gaps:** the cheap pair plus judge finds about half of the frontier's gaps (19 full and 10 partial
  matches out of 49), and finds about 30 real gaps the frontier did not record, including a genuine core
  bug (Enqueue drops `QueueProgress.cost` unless `front: true`; the Disco judge reproduced it).
- **Guide questions:** close to the frontier: 26 of 31 frontier questions matched in substance.
- **Scores:** the merged result runs lower and harsher than the frontier: about 1 point and 10 to 15 fit
  points under it, and 3 points under on Slay the Spire (6/58 "strains" against 9/95 "fits"). Do not mix
  cheap-wave scores with frontier scores in one league table.
- **Cost:** about **$4 to $5 per game** in model spend (estimate below), plus my own orchestration time.
- **Recommendation:** run the waves with Haiku plus Gemini 4 Hydrogen plus an Opus judge, give the judge
  an explicit "what did both miss" pass, and keep a frontier layout on 2 or 3 games per wave to calibrate.

## Setup and why

| Role | Model | Route |
|---|---|---|
| Cheap layout A | Claude Haiku | Claude Code subagent with file access and the checker |
| Cheap layout B | Gemini 4 Hydrogen | GenMedia `genmedia_generate_text` through Hodor, context as PDFs, 4 to 5 relay calls per game |
| Judge | Claude Opus | Subagent with `judge-rubric.md`, not allowed to open the frontier layout |

The second maker had to be Google: the GenMedia OpenRouter routes (DeepSeek, GPT-6 Luna, Qwen) take no
files or PDFs, and core.json alone is 474 KB, so they could not be given the model. Gemini direct takes
PDFs from GCS.

Games: Slay the Spire (deckbuilder), Disco Elysium (dialogue RPG), Beat Saber (VR rhythm), Minecraft
(voxel sandbox).

Files: `brief.md` (cheap-model brief), `judge-rubric.md`, `tools/tuning.mjs`, `<game>/haiku.json`,
`<game>/gemini.json`, `<game>/judged.json`, `<game>/judge.md`, `compare-notes.md` (gap-by-gap mapping),
`usage-log.txt`.

All 8 cheap layouts pass the checker with 0 errors, every scenario passing and every table tuned.

## Per game

| Game | Haiku | Gemini | Rubric H / G (of 35) | Merged | Frontier | Gap recall (full + partial of frontier) | Extra real gaps | Questions matched | False claims |
|---|---|---|---|---|---|---|---|---|---|
| Beat Saber | 6, 60% | 7, 75% | 27 / 29 | 6, 65%, strains, 11 gaps | 7, 80%, 10 gaps | 3 + 3 of 10 | 5 | 7 of 8 | 0 |
| Minecraft | 6, 55% | 7, 78% | 27 / 29 | 6, 64%, fits with ext., 20 gaps | 7, 76%, 17 gaps | 6 + 4 of 17 | 8 | 7 of 8 | 2 |
| Disco Elysium | 6, 60% | 8, 85% | 25 / 28 | 7, 70%, fits with strains, 16 gaps | 7, 72%, 11 gaps | 5 + 3 of 11 | 7 | 7 of 8 | 2 |
| Slay the Spire | 6, 60% | 7, 78% | 30 / 26 | 6, 58%, strains, 20 gaps | 9, 95%, 11 gaps | 5 + 0 of 11 | 11 | 5 of 7 | 2 |

What the pair tends to miss is the deep, scenario-found kind of gap: ordering (StartTurns runs before the
encounter spawns), values fixed at spawn (max health), clamps that swallow a pick, a field that names the
wrong thing (Kill's `by`), save rules (permadeath), and dry-run limits (critical rolls). What it finds
that the frontier did not is breadth: unused fields (retain, ethereal, innate), engine mappings that assume
networked play, float drift, missing per-turn refill rules.

Gemini's layouts were wider and won the rubric in 3 of 4 games, but on Slay the Spire it claimed the model
pays card costs and builds the run map when its own links and hand-written state did that, and its scores
were the least honest (7 to 8 every time). Haiku drove less of each game but its gaps were deeper and its
scores matched the evidence. The pair works because they fail differently.

## Cost

Real spend from FinOps for the day (`finops_mcp_query_ai_spend_by_model`):

| Model | Day total | Trial share | Per game |
|---|---|---|---|
| Gemini 4 Hydrogen | $8.16 (3.63M in, 0.36M out) | assumed nearly all trial | about $2.00 |
| Claude Haiku | $2.03 (Anthropic source lags; may include other use) | upper bound | about $0.30 to $0.50 |
| Claude Opus judge | not separable from the day's $138 of Opus (this thread's own work is in it) | estimate from about 125k tokens per judge, mostly cached reads | about $1.50 to $2.50 |

So about $4 to $5 per game, or $80 to $100 for a wave of 20, before orchestration. Subagent token totals:
Haiku 205k to 323k per game, judges 106k to 140k per game.

## Problems met

- **Gemini timeouts.** Three calls ended with "model could not complete" after about 5 minutes. Splitting
  into small parts (scenarios, fixes and tuning, review) at MEDIUM thinking fixed it.
- **Approvals.** Hodor auto-approve lapsed mid-run and three calls waited. A wave needs auto-approve on for
  its whole length.
- **Relay effort.** Each Gemini layout took 4 to 5 calls plus merging and a fresh checker state PDF
  between calls. That was the slowest part of the trial and it runs on Opus turns. For a wave it should be
  a script, or Gemini should be replaced by a second Claude-route cheap layout if the cost of relay turns
  outweighs Gemini's breadth.

## Recommended wave setup

1. **Two cheap layouts per game:** Haiku (subagent) and Gemini 4 Hydrogen (relay in small MEDIUM parts).
   A third cheap layout adds cost without fixing the main weakness, which is depth, not breadth.
2. **Opus judge with a second pass:** after merging, the judge spends a fixed budget running the merged
   scenarios against the checker looking for what both missed (ordering, spawn-time values, clamps, save
   rules). The judges already found 2 or 3 real gaps per game unprompted; this makes it the job.
3. **Calibration:** keep a frontier layout on 2 or 3 games per wave so the cheap-wave scores can be read
   against frontier scores, and treat the two score scales as separate.
4. **Before the wave:** Hodor auto-approve on for the run, and fix or note the Enqueue cost bug in core,
   since every game with queues will trip over it.
