# Working in this repository

- Many separate projects share this repository. Each has its own folder and README: read that README first, and change only that folder
  unless the task needs more. `README.md` is the index.
- Some games have a different name on the site than their folder (`web/museum` is `nothing-moves`). The table in `README.md` has the names.
- Read `STANDARDS.md` once. Every project passes the gate (`node scripts/check.mjs <project>`) before it is pushed. Do not weaken it to get a pass.
- Start new work from the default branch, and get finished work back into it, so that projects do not pile up on separate branches.
- This repository is public. Never commit keys, scans of a home, or assets whose licence forbids sharing.
- Built files and downloads stay out of Git. Each README says how to rebuild them.
- `web/index.html` and `web/covers/` are the live menu. Publish only with `scripts/publish_pages.sh`, and only when asked.
- New game or film: `node scripts/new_project.mjs`, never an empty folder. Models only through `scripts/asset.mjs`, recorded sounds only through
  `scripts/sound.mjs`. Shared code is in `web/kit/v1`;
  live games load it, so what a function there does must not change.
- Before looking for another tool or library, read `docs/TOOLS.md`.
- Never read `assets/catalog.json` or anything minified; search with `node scripts/asset.mjs find <words>`.
- Each craft has a skill: `SKILLS.md`. When you learn something that will help next time, put it there with the grow-skills skill, not in this file.
