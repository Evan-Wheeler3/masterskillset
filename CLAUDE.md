# Working in this repository

- Many separate projects share this repository. Each has its own folder and README: read that README first, and change only that folder
  unless the task needs more. `README.md` is the index.
- Some games have a different name on the site than their folder (`web/museum` is `nothing-moves`). The table in `README.md` has the names.
- Put a new project in its own folder with its own README, and add one line to the index. Keep details out of the main README.
- Start new work from the default branch, and get finished work back into it, so that projects do not pile up on separate branches.
- This repository is public. Never commit keys, scans of a home, or assets whose licence forbids sharing.
- Built files and downloads stay out of Git. Each README says how to rebuild them.
- `web/index.html` and `web/covers/` are the live menu. Publish only with `scripts/publish_pages.sh`, and only when asked.
- Checks that need no build: `node web/strange-skies/test.mjs`, `node web/hako-drift/test.mjs`, `node web/dead-even/weigh.mjs`.
