# Videos folder

Drop your how-to videos in this folder using these exact filenames, and they'll automatically show up in the matching step (just reload the page — no other changes needed):

| Step | Filename |
|---|---|
| 1. Create Your Project | `01_ProjectSetup.mp4` |
| 2. Basic Navigation | `02_BasicNavigation.mp4` |
| 3. Block Out Your Island | `03_BlockOut.mp4` |
| 4. Add Your Core Game Loop Devices | `04_CoreDevices.mp4` |
| 5. Make It Look Good | `05_LookGood.mp4` |

Use `.mp4` (H.264) for the widest browser compatibility. Until a file is present, that step shows a "Video slot" note naming the exact file it wants, instead of a broken player.

The videos are not in the repository: `.gitignore` keeps every video and audio extension out, because these files run from 26 MB to 262 MB and GitHub refuses anything over 100 MB. This folder is the only place they exist, and `tests/guide.test.mjs` checks that the five names above are still the five names the walkthrough asks for.
