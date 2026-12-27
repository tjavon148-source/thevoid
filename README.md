# The Void site
Marketing site for The Void (gethevoid.com). Start with CLAUDE.md and BRIEF.md.
Assets are in `assets/`, the current single-page version is in `reference/`.

## How the site is built and deployed
- Edit `src/pages/*.html`, `src/partials/*` and files in `public/`, then run `node tools/build.mjs`. Links, prices’ Stripe addresses and the launch switch are in `site.config.json`. Check with `node tools/check-site.mjs`. It writes the finished site into `site/`, which is committed.
- Cloudflare serves `site/` as-is (see `wrangler.jsonc`), so there is no build step on Cloudflare. Always commit `site/` together with the source.
- `tools/shoot.py` takes desktop and phone screenshots; `tools/interact.py` clicks through the demo.

## Motion
- `public/js/home.js` runs the highlights and the showcase film window, and fills in the small sample pictures. Without it the highlights are four still pictures and "Watch the film" opens the file.
- `public/js/site.js` runs on every page: buy and Discord links, and the phone menu.
- Older homepages are in git history: the film in a plain player at `c7aac34`, the candle valley with the scrolling journal window at `c230876`, the black hole at `23e56cb`.
