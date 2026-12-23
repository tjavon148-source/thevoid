# Build brief: gethevoid.com

## Product facts (do not change without asking)
- Name: **The Void**. Tagline: "The trading journal that lives on your chart."
- A Chrome extension that overlays TradingView. Imports Tradovate order CSVs, pairs fills into trades, dashboard (month calendar, equity curve, win rate, profit factor), trade review (setup tags, notes, R multiple, recap videos), weekly reviews, pre-trade checklist, cockpit (session clock, daily limits, mood check-in), share cards, multiple accounts, backups to a folder, and a PIN-locked Vault for private notes.
- Data stays in the user's own browser. It never connects to a broker, never places trades, gives no signals.
- Price: **$15 one time**, no subscription. Checkout: Stripe Payment Link https://buy.stripe.com/aFafZgfVj79r5Jq0zffw400 (set in `LINKS.buy`, public/js/site.js). Whop is no longer used.
- Purchase flow: Stripe checkout -> /thanks/?session_id=... -> the page polls the bot Worker (`/purchase`), which shows the buyer's personal key (`VOID1.`, tied to the purchase) and a one-time purchase code. The thanks page holds the Chrome Web Store install button.
- Install: from the Chrome Web Store (no unzip, no Developer mode). The store link appears only on the post-purchase page (/thanks/), not on public pages.
- Discord is optional: support, updates, buyers chat. Buyers type `/claim <purchase code>` in get-access to get the Buyer role. Lost keys: "Get my key" in the downloads channel, or support email.
- Requirement: Chrome on a desktop or laptop. Say so before purchase (hero, price card, FAQ).
- Refunds: Stripe refunds or disputes revoke the purchase code and Buyer role (bot/src/purchase.js). Refund wording and Draft labels on legal pages are the owner's decision; do not change them without asking.
- Domain: https://gethevoid.com (Cloudflare). Discord invite: https://discord.gg/gethevoid (`LINKS.discord`).
- Support email (to set up): support@gethevoid.com.
- Not affiliated with TradingView, Tradovate, any prop firm or data provider. Keep the full disclaimer in the footer (see reference/v2-home.template.html).

## Brand
- Reworked December 2026 (owner's pick, "Onyx"). Near-black with ivory; green and red only mean up and down. Tokens: bg #08090b, solid #14171a, ink #f3f3f0, muted #a4aaad, button #f2ede1, win #4fd6a0, loss #f3737c. All of them live at the top of public/css/site.css.
- Font: Instrument Sans everywhere, 400, 500 and 600.
- Signature: candles falling on the left and climbing on the right, in the V of the logo, at several depths of focus. No space or galaxy theme: the owner dropped the black hole and the stars as too childish. Do not bring back stars, floating dots or heavy zooming.
- Logo: assets/brand/mark.svg (red ring cut by a V). On the site the mark is drawn in ivory (src/partials/header.html); the red one stays the browser tab and extension icon. Share image: public/og.png.

## What exists
- The live site is built from src/ and public/ (see README.md). reference/v2-home.template.html is the original single-page site (hero black hole, pinned dashboard reveal with three highlight beats, trade and vault split rows, toolbox list, how-to-get-it, FAQ, footer). It has `{{DASH}}`, `{{TRADE}}`, `{{VAULT}}` image placeholders; the real images are in assets/screens/. Port it, do not copy it blindly: improve structure and performance.

## Goal
Turn the single page into a small, genuinely impressive product site that sells a $15 download to traders arriving from TikTok on phones. Highest priority is trust and clarity; effects serve the product, never hide it.

## Site map
1. **Home**: candle valley and headline, a moving strip of sample trades, then one tilted journal window that stands up and walks through Import, Review, Improve. Then features, price, questions. Buy button near the top, in the price section and at the end.
2. **Live demo** (/demo): clickable replica of dashboard, trades list, trade detail and vault lock screen, running on built-in sample data. No real extension code, no network calls. Click a day, open a trade, switch Today/Week/Month. Label "Sample data". This is the key conversion feature.
3. **Setup** (/setup): public install guide. Steps: get your key (thanks page), install from the Chrome Web Store (button on the thanks page), pin the extension, open TradingView and activate the key, import Orders CSV, first settings (time zone, fee per contract, risk limits). Say to back up before updating.
4. **Changelog** (/changelog): honest, short entries. Start with 0.1.0.
5. **Legal**: /terms, /privacy, /refunds (drafts; flag as needing the owner's lawyer review before launch). Privacy: the site uses cookieless analytics only.
6. **Pricing/Buy section** on Home: $15 one time, what is included, desktop Chrome requirement, refund line, FAQ, Stripe checkout button.
7. **Thanks** (/thanks/, noindex): key, purchase code, Chrome Web Store button, optional Discord.

## Visual and motion
- Hand-written scroll motion in public/js/home.js, no libraries. One big camera-style move only (the window standing up).
- Never animate a blur radius: it makes scrolling stutter. Fade between a sharp and a soft copy instead.
- No autoplay audio. Respect prefers-reduced-motion everywhere (static fallback). Phones get a lighter version (lower DPR, fewer effects, no pin if it hurts usability).

## Technical
- Static site; the only backend is the bot Worker in bot/ (Discord interactions, Stripe webhook, /purchase for the thanks page, KV storage). Original suggestion: Astro (static output) with islands for the interactive parts, or Vite plus plain TS. Choose what keeps the demo simple and the bundle small and say why.
- Deploy: GitHub repo with Cloudflare auto-deploy on push to main (Workers static assets or Pages). The current live site is a Cloudflare project named `thevoid`; attach gethevoid.com there.
- Analytics: Cloudflare Web Analytics only (cookieless). No other trackers.
- SEO: titles, descriptions, canonical gethevoid.com, Open Graph and Twitter cards (og.png), sitemap.xml, robots.txt, structured data for SoftwareApplication. Target phrases: "Tradovate CSV journal", "TradingView trading journal extension".
- Fonts self-hosted (woff2) for speed and privacy where possible.
- Accessibility: keyboard focus visible, semantic headings, alt text, contrast AA, no motion-only information.

## Quality gates (check before every deploy)
- No console errors on desktop and a 390px phone viewport; no horizontal overflow.
- Lighthouse mobile: Performance 85+, Accessibility 95+, SEO 95+ (report actual numbers).
- Screenshot every page at 1440 and 390 and look at them. Check text over the candles stays readable.
- Links: Buy buttons go to the Stripe Payment Link; Discord buttons go to the invite. No Chrome Web Store link outside /thanks/.
- Copy: no earnings claims, no fake social proof, disclaimer present.

## Process
1. Propose two or three visual directions for the Home story (short descriptions and a quick static comparison), let the owner pick one, then build.
2. Build order: foundation and deploy pipeline, Home, Demo, Setup, Changelog, Legal, polish and performance.
3. After each milestone, deploy and give the owner the live URL and a two-line summary.
