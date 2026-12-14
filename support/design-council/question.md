# Council question: how should Forge ask about the look and feel of a game?

You are one of several expert advisers (art directors, game designers, UX writers) asked the same question independently. Please give your own view; do not hedge towards a consensus. Plain UK English.

## What Forge is

Forge is a web guide that helps people design a game for a Fortnite island built in UEFN (Unreal Editor for Fortnite, a 3D engine), and writes a **game design document (GDD)** from their answers. Users range from a teenager doing a weekend game jam to a studio planning a full release. Most are not artists. The guide works by asking one short question per page, with picture tiles and a "Best guess" already chosen from earlier answers, so people can click through fast. There is also an optional chat mode where an AI fills the same answers from a free-text description.

Before the design questions, the guide now asks a **project scope** question first: why it is being made (game jam, learning, for fun, portfolio, prototype or pitch, release and earn, client or brand work, full production), how long there is (a week or less up to several years), who is making it, and therefore the depth (Sketch, Standard, Full, Production). It then asks for an optional free-text **"Describe your game"**, then how the game plays (what players do, game type, camera, controls, how you win).

## How the guide handles the look today ("Part 2: How it looks")

In order:

1. **Brand** (optional): build in an existing brand's look. A brand locks style, colours and characters.
2. **Setting: "Where is it set?"** 9 groups (Modern day, Nature, Arenas and abstract, Fantasy, Sci-fi, Spooky, History, Industrial, Toy-sized) with 73 settings. Each setting carries a written direction, four *non-game* inspirations (for "Suburbs": estate agent photos, paperboy rounds, garden centre catalogues, neighbourhood watch signs), six named colours and fonts.
3. **Tone: "How should it feel to play?"** 19 tones in 5 families: Fast and testing (So fast you barely think, Sweaty and competitive, Brutal but fair, Punishing and proud of it); Funny and wild (Loud and stupid, Chaotic, Dry and deadpan, Weird played straight); Dark and tense (Tense then sudden, Slow and creeping, Cute on the surface); Calm and friendly (Cosy and unhurried, Gentle you can't really lose, Steady and satisfying, Better with friends); Big and curious (Grand and serious, Feel like a hero, Full of wonder, Quiet and curious). Each tone carries a pillar, a lighting line, pacing and music notes.
4. **Art style family** (8): The Fortnite look, Real world, Cartoon and comic, Simple shapes, Retro 3D, Flat and drawn, Made by hand, Bold colour.
5. **Art style** (28 inside the families), e.g. Bright and bold, Hand-painted, Cosy toy-box, Dark storybook, Photoreal, Cel-shaded toon, Anime, Comic book, Painterly, Low-poly, Voxel, Nineties 3D, Old TV and VHS, Pixel art, Hand-drawn, Storybook watercolour, Clay, Paper and card, Toy plastic, Black and white, Neon night. Each has a one-line meaning and "look words" for an image prompt.
6. **Colours**: the setting's six colours, or one of 8 mood sets (Bright toy, Warm sunset, Cold and clean, Pastel, Muted earth, Dark with one glow, Black white and one colour, Neon on black), or "make your own" with colour-harmony rules. Colours have roles (ground, structure, light, signal, objective, danger, health) and a readability warning. A mock-up scene previews them live.
7. **How it looks**: a summary page of best-guess cards; each opens its own page: Light (8 times of day, plus fog), Characters you add (Fortnite characters, made to match the style, creatures, robots, shadows, none; players keep their own Fortnite outfits), World build (Fortnite pieces, plus imported kits, from scratch, simple shapes), Menus/UI style, HUD amount and contents, Finish (clean, soft glow, dreamy, gritty film, inked outlines, toon shading, old TV, pixelated, black and white).

Best guesses come from the game type, the tone and the setting. The GDD gets an "Art direction" section (style summary, colours with hex codes, light, world, characters, UI, HUD, finish, what is hard to build) and one assembled image prompt.

**Known weaknesses.** Everything is pick-from-a-list: there is nowhere to name a reference ("Cuphead came from 1930s rubber-hose cartoons"), nothing outside the lists can be expressed, the emotion question comes after the setting, and the output is a GDD paragraph plus one prompt, not a reusable style guide for generating consistent images.

## The owner's draft pipeline (to critique, not just accept)

1. **Emotion first**: how do you want players to feel?
2. **References**: games, but also anything else (films, cartoons, artists, places, eras, objects) that is close to what they want. The owner thinks references answer many later questions and keep generated art on target.
3. **Colour palette / gradient.**
4. **Specifics.**
5. From the above, build a **prompt style guide** (a reusable description that keeps every generated image consistent).
6. **What the world looks like**, then generate images of the world.
7. **The player character and the common enemies**, generating images of each.

Image generation will be tested separately; assume it will exist.

**A second requirement from the owner:** the free-text "Describe your game" answer must **pre-select the art answers** (feeling, references, palette, style and so on), as it already does for the technical questions. Each pre-selected answer is tagged "From your description" until the creator changes it. Naming a known game fills that game's answers; any other description is read by an AI. So your route should say what can be pulled from a description, how sure it is, and how the creator sees and corrects it.

**The hard constraint:** the questions must never limit someone with a strong idea. A person with a vivid, unusual vision must come out with a great GDD that captures *their* vision, not the nearest tile. At the same time, a beginner with no idea must still get through quickly with good defaults.

## What we want from you

Propose **one coherent route** for the design-side (look and feel) questions. Be opinionated. Structure your reply with these headings:

1. **Your route in one paragraph**: its philosophy and name.
2. **The questions, in order.** For each: the wording on screen, the answer format (tiles, free text, image picks, sliders, upload, chat...), why it is at that point, what it feeds (GDD section, style guide, image prompts, later best guesses), and whether a beginner can skip it.
3. **References.** How to ask for them, how to handle non-game references, how to turn a reference into usable direction (what to borrow and what to leave), and how to avoid copying a specific existing game's look or IP.
4. **Pre-filling from the description.** Which of your questions a description can answer, which it cannot, and how the "From your description" answers are shown so a creator notices and corrects a wrong guess.
5. **Not limiting strong ideas.** Concrete mechanisms (for example: free text first and tiles as fallback, "none of these" paths, AI reading free text into the structured fields, letting the creator overrule any guess).
6. **How project scope changes it.** What a game jam gets versus a full production.
7. **The prompt style guide.** What it should contain (fields, a worked example), how it is built from the answers, and how it keeps the world, player character and enemies consistent across many images.
8. **Where image generation fits**: at which points to show images, what to generate, and how the creator steers ("more like this, less like that").
9. **Critique**: what is right and wrong in the owner's draft, and in the current guide. What would you cut?
10. **Biggest risk** of your route, and how to check it with real users cheaply.

Keep it under about 2,500 words. Do not write code.
