# Working in this repo

- **Keep everything uploaded to GitHub.** After every finished, checked change, commit it and push to
  `origin/main` (https://github.com/nixies78/ForgeMVP) without waiting to be asked. Never leave work
  only on disk. The repository is public: anything committed is published.
- Run `npm test` before pushing; it must pass.
- This copy runs locally at http://forgeflavio.localhost:8650/ with live reload (settings in the
  git-ignored `.local/settings.ini`; see the README). Pages refresh themselves when files change.
- Home page mockups live in `public/concepts/<n>-<name>/` and are listed on `public/mockups/index.html`;
  the shared design brief is `support/home-concepts-brief.md`. The other page-type sets (questions,
  lessons, randomiser, and the AI chat wireframes) are in the same folder and behind the same index;
  each set's brief is in `support/` and the living record of directions taken is
  `support/mockup-directions.md`.

## The feedback to-do list

The team sends notes from the **Feedback** pop-out on every page; a designer approves them on
`public/feedback.html`; approved notes form the to-do list. When asked to "work through the feedback":

1. `node tools/feedback.mjs todo` writes the open items to `.local/feedback/TODO.md`. Read it. Each item
   names the page (a path under `public/`), the screen, the element pointed at, and the images on the page
   by file path, so no screenshot is needed. Where an item has **What to do (reviewed)**, that wins over
   what was asked.
2. Fix them one at a time, run `npm test`, commit and push as usual.
3. Tick each one off: `node tools/feedback.mjs fix FB-0007 "what was done" --commit <sha>`. It then shows as
   fixed on the review page. If an item is unclear or can't be done, say so to the owner rather than
   guessing; don't mark it fixed.

The team code the tool needs is in `.local/feedback.code` (git-ignored). Never print or commit it.
