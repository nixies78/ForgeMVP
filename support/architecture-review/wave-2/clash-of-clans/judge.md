# Clash of Clans: judge's verdict (wave 2)

**Better layout: Gemini, 27/35 against Haiku's 24/35.**

Both files have 0 errors, 6/6 passing scenarios, fully tuned tables and no extensions. Many passes prove less than they claim.

- **Gemini** runs real command chains: placement with overlap refused, a real-clock upgrade, a raid from Hit to Kill to stars and trophies, Rage reverting, clan ranks. All its gaps are true or partly true. Its 7/75 self-score is too high: offline catch-up trains one troop, collectors pay a flat 50 gold, and timers and machines are not saved.
- **Haiku** injects 50 wall deaths instead of fighting. Its 30 s build and 20 s training finish in one tick. Two claims are false: collectors do not fill storage, and loot can be written with currencies. It found that RunMachines has no owner, and its 5/55 is fairer.

## Top disagreements
- **Builders:** Haiku used a queue, Gemini a timer per upgrade. Neither works: a queue has one head, so builders cannot work in parallel, and timers cannot cap builders or charge at the start.
- **Resources:** Haiku used items, Gemini currencies. Currencies fit better. Neither enforces a storage cap.
- **Score:** Haiku 5/55, Gemini 7/75. I put it at 4/45.

## What both missed (12 gaps, 8 from the core-system probe)
- **Enqueue drops the first item's cost**, so every timer finishes in one tick. Items keep no cost of their own, and leftover progress is lost: 6 hours offline trains one troop.
- **A raid round ending wipes saved villages.** The forget cascade deletes saved Structures and Machines along with round-lifetime entities. The round end also clears village timers.
- **Outcome is one game-wide row**, so a second raid's result is refused.
- **Collectors never pay out properly:** ItemProduced has no count and output never reaches a wallet.
- **Upgrades keep the level-1 body and health.**
- **realNow restarts each match while lastSeen is saved**, so time away can go negative. Nothing sends PlayerSeen, so OfflineTimePassed never fires in play.
- **Smaller:** storage caps are not enforced, forEach rows see earlier rows' changes, and a system reaction runs machines twice.

## Merged verdict
**4/10, 45% fit: strains.** The building blocks exist, but core bugs break the village loop, and no command snapshots a base for an async raid. Fixing the bugs would lift the fit a lot.
