# Bellreach — sound and effects

Part of the spec. Everything is triggered from Verse (`fg_course_fx_component` listening to the game manager and the
components). CHECK first how Scene Graph plays sound and particles in 44.00; if there is no Scene Graph sound
component, an Audio Player device would be needed: ask Ed before placing it.

Sound matters more in a climb than in a race: long stretches of quiet tension, so ambience carries the mood.

## Events

| Moment | Sound | Effect |
| --- | --- | --- |
| Banner reached (`CheckpointEvent`) | a deep warm chime and cloth flapping | `NS_FG_BannerGlow`, banner unfurls |
| New best height (crossing the saved best) | a soft rising tone | a small gold toast |
| Back at banner after the clouds (`RespawnedEvent`) | a soft whoosh | `NS_Default_PropSpawn` at the banner |
| Crumbling tile shakes / drops | stone and wood creak, then a crack | dust |
| Steam vent puff | a hiss, in its rhythm | steam (library or Niagara) |
| The bell (`FinishedEvent`) | the bell itself, ringing out across the whole island (everyone hears it) | `NS_FG_BellRing` |

## Ambience by height (the main sound design)

| Zone | Ambience |
| --- | --- |
| Start plaza, Sunken Temple | birds, water from the waterfall, leaves |
| Tumbled Village | creaking timber, a distant dog, wind in chimneys |
| Shipwreck Rigging | rope and hull creaks, flapping canvas |
| Crane Yard | metal groans, wind through girders, distant clanks |
| Balloon Drift | open wind, burner puffs, cloth |
| Sky Temple | high thin wind, a soft choir-like pad, the bell's hum near the top |

Wind gets stronger with height everywhere. A gentle music loop, low under the ambience, quieter while climbing and
fuller on the plaza and the summit.

## Sources

Fortnite library sounds first (search with `EditorToolset.AssetToolset`: "wind", "creak", "rope", "bell", "chime",
"birds", "steam"). MetaSounds (`MS_FG_*`) only where nothing fits. Niagara: `NS_FG_BannerGlow`, `NS_FG_BellRing`;
library effects for dust and steam.

## Proof

Each event's trigger in `GetVerseOutput` (a `Print("fx: banner")` line per sound); effects visible in the full-climb
recording.
