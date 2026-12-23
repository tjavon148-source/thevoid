# The Void site
Marketing site for The Void (gethevoid.com). Start with CLAUDE.md and BRIEF.md.
Assets are in `assets/`, the current single-page version is in `reference/`.

## How the site is built and deployed
- Edit `src/pages/*.html`, `src/partials/*` and files in `public/`, then run `python3 tools/build.py`. It writes the finished site into `site/`, which is committed.
- Cloudflare serves `site/` as-is (see `wrangler.jsonc`), so there is no build step on Cloudflare. Always commit `site/` together with the source.
- `tools/shoot.py` takes desktop and phone screenshots; `tools/interact.py` clicks through the demo.

## Motion
- `public/js/home.js` draws the candles, fills in the sample month and moves the journal window with the scroll. It sleeps when nothing moves; reduced motion shows finished screens.
- `public/js/site.js` runs on every page: buy and Discord links, and the phone menu.
- The black-hole version (before December 2026) is in git history, last at commit `23e56cb`.
