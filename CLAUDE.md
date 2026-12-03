# Working in this repo

- **Work stays where it is until the owner asks for a sync.** Do not commit or push on your own initiative, and
  do not treat a finished change as a reason to sync: leave it in the working tree and report what changed.
  Commit and push only when the owner explicitly asks - "push", "commit this", "sync". The repository is public,
  so anything pushed is published the moment it lands, and a push also redeploys the live site.
- When the owner does ask for a sync: make sure `npm test` passes, commit the finished work with a message that
  explains it, then push to `origin/main` (https://github.com/nixies78/ForgeMVP).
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
2. Fix them one at a time and run `npm test`. Leave each change in the working tree: committing and pushing
   happens when the owner asks for a sync, not automatically (see the rule at the top).
3. Tick each one off: `node tools/feedback.mjs fix FB-0007 "what was done" --commit <sha>`. It then shows as
   fixed on the review page. If an item is unclear or can't be done, say so to the owner rather than
   guessing; don't mark it fixed.

The team code the tool needs is in `.local/feedback.code` (git-ignored). Never print or commit it.
