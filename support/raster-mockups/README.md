# R2c's layout in five other themes

Five full-page rasters answering the question: what would the `randomiser-2c-portrait` layout look like if it
were built into the other five page themes? Nothing here is a coded mockup - each is a throwaway page rendered
to a still so the direction can be judged before anything is built.

**The split that matters.** "The 2c layout" is two things, and they behave differently:

- **The portrait reel widget** - one window with three slices, the count in brackets beside each column name,
  a 112px picture, the name under it, the kind tag beneath that, a hold key under each reel, and the spin,
  unlock and sound keys in the rail. No panel head, no status line, no result text inside it. This ported
  without argument in all five: same markup, same measurements (880px, 200px entries, 3.25rem name block).
- **The moulded device case** - 2c's own material. This is the part that has to be re-decided per theme. Each
  still gives the widget the material the theme already uses for a container, and the case's corner radius
  follows the theme's own corner language.

So these are five *materials* around one *layout*, not five recolours of one page.

## The five

| still | theme | the case is made of | the spin key is | artwork |
| --- | --- | --- | --- | --- |
| `randomiser-2c-in-9-spotlight.png` | 9-spotlight | the theme's frosted card (80% white, 22px blur) on the purple-to-pink stage, character breaking out behind it | 9's ink pill | indigo body, pink highlight |
| `randomiser-2c-in-1-cinematic.png` | 1-cinematic | a recessed plate: `#101014` inside the plate's hairline and 18px corner, under the theme's hero art and its blue bloom | the theme's blue-to-lilac gradient pill | blue edge, lilac body, white highlights |
| `randomiser-2c-in-3-lobby.png` | 3-lobby | 2c's case sunk into the theme's pass panel - purple-to-indigo gradient, 14px, white hairline - with the level chip, energy bar and badge row carrying the panel | 3's yellow play key, clipped corner and hard shadow side | indigo body, pale lavender highlight |
| `randomiser-2c-in-10-uefn-editor.png` | 10-uefn-editor | the theme's docked panel: flat `#18181C`, `#28282C` hairline, 8px corner, no shadow anywhere - the moulding removed entirely | UE's flat accent button | accent blue body, lavender highlight |
| `randomiser-2c-in-12-launcher.png` | 12-launcher | the store's Discover tile: `#14181E` inside a white-15% hairline, 12px, with the Randomise card's indigo corner spotlight | the store's one blue action, flat | indigo edge, blue body, white fill |

Each still also carries that theme's own hero treatment and its own pitch section, because the point is what
the *page* would look like - not only the widget.

## How they were made

One shared fragment (`machine.html` + `machine.css`, the widget's markup and geometry, byte-identical in all
five) assembled with a shared page frame (`page.css`) and one theme stylesheet per still. The theme may only
recolour the machine through its variables and set the case's corner radius; every measurement stays the
machine's. No JavaScript: every still shows all three reels and all three keys free, because the five are
compared side by side and a held reel would be comparing a state as well as a material.

Those sources live in the git-ignored `.scratch/raster/` and are not part of the repository - these PNGs are
the artefact. Rendering: headless Chrome at 1425px, full page.

## The verdict, in one line

The **layout travels everywhere; the case does not.** `10-uefn-editor` and `12-launcher` needed the least
translation, `9-spotlight` and `1-cinematic` needed their own framing, and `3-lobby` needed the most - and in
that one the panel around the machine does the theme's work rather than the case. If all five were built, the
set would be one layout in five costumes, which is worth knowing before committing to build them.
