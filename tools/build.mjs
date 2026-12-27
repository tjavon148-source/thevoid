// Builds the website into ./site: node tools/build.mjs   (Cloudflare serves ./site as it is, so commit it too.)
// Pages: src/pages, shared parts: src/partials, everything else: public. Links and switches: site.config.json.
// {{#launch}}…{{/launch}} shows only when "launch" is true in the settings, {{^launch}}…{{/launch}} only when it is false. Same for signin, selling, released (Journal 0.10.0 is out in the Chrome store) and discord (our bot still runs there).
// "launch" on with "selling" off: the site is public and in search, but says the plans aren't on sale yet. Turn selling on once the Stripe links, the payment service and Journal 0.10.0 are live.
import { createHash } from 'node:crypto'; import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path';
const root = join(import.meta.dirname, '..'), out = process.env.SITE_OUT || join(root, 'site'), read = (...p) => readFileSync(join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const c = { ...JSON.parse(read('site.config.json')), ...JSON.parse(process.env.SITE_CONFIG || '{}') }, part = (f) => read('src', 'partials', f).trim();
const link = (x, host) => { if (x && !x.startsWith(`https://${host}/`)) throw Error(`This link should start with https://${host}/: ${x}`); return x; };
link(c.buy.month, 'buy.stripe.com'); link(c.buy.year, 'buy.stripe.com'); link(c.portal, 'billing.stripe.com');
if (c.selling && !c.launch) throw Error('"selling" needs "launch" too.');
if (c.selling) {   // nothing half-connected goes on sale
  const missing = [[c.buy.month, 'buy.month'], [c.buy.year, 'buy.year'], [c.portal, 'portal']].filter(([v]) => !v).map(([, n]) => n);
  if (missing.length) throw Error(`Not ready to sell. Missing in site.config.json: ${missing.join(', ')}`);
  if ([c.buy.month, c.buy.year, c.portal].some((x) => /\/test_/.test(x))) throw Error('Not ready to sell: a link still points to Stripe’s practice mode.');
}
if (c.signin && !(c.api && c.portal)) throw Error('"signin" needs "api" and "portal" too.');
const ORDER = ['/', '/features/', '/pricing/', '/whats-new/', '/help/', '/signin/', '/account/'];
const NAV = [['/', 'Home', 'index'], ['/features/', 'Features', 'features'], ['/pricing/', 'Pricing', 'pricing'], ['/help/', 'Help', 'help'], ['/signin/', 'Sign in', 'signin']];
const HERE = { '/features/': 'Features', '/pricing/': 'Pricing', '/help/': 'Help', '/signin/': NAV[4][1], '/account/': 'Your Journal', '/whats-new/': 'What’s new', '/terms/': 'Terms', '/privacy/': 'Privacy', '/refunds/': 'Refunds', '/manage/': 'Your plan', '/affiliates/': 'Affiliates', '/affiliate-terms/': 'Affiliate terms', '/thanks/': 'Your key' };
const item = ([href, label, icon], path) => `<a href="${href}" data-tip="${label}"${href === path ? ' aria-current="page"' : path === '/account/' && href === '/signin/' ? ' aria-current="true"' : ''}><svg class="ico"><use href="#i-${icon}"/></svg><span class="word">${label}</span></a>`;
const arrow = '<svg><use href="#arrow"/></svg>', say = `<span>${c.selling ? 'Get the Journal' : 'Not on sale yet'} · $20 a month</span>`;
const purchase = c.buy.month && c.buy.year && (c.selling || !c.launch) ? `<a class="buy" id="purchase" data-buy href="${c.buy.month}" data-month="${c.buy.month}" data-year="${c.buy.year}">${say} ${arrow}</a>` : `<button class="buy" id="purchase" data-buy>${say} ${arrow}</button>`;
const portal = c.launch && !c.selling ? '<p class="error" role="note">The plans aren’t on sale yet, so there’s nothing to manage here. If you already bought the Journal, your key keeps working.</p>' : c.portal ? `<a class="buy" href="${c.portal}" rel="noopener">Continue to Stripe ${arrow}</a>` : '<p class="error" role="note">Stripe isn’t connected on this copy of the site yet.</p>';
const when = (html) => { for (const k of ['launch', 'signin', 'selling', 'released', 'discord']) html = html.replace(new RegExp(`{{#${k}}}([\\s\\S]*?){{/${k}}}`, 'g'), (_, x) => (c[k] ? x : '')).replace(new RegExp(`{{\\^${k}}}([\\s\\S]*?){{/${k}}}`, 'g'), (_, x) => (c[k] ? '' : x)); return html; };
const attr = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

if (existsSync(out)) rmSync(out, { recursive: true });
cpSync(join(root, 'public'), out, { recursive: true });
const base = ['style', 'features', 'polish', 'site']; writeFileSync(join(out, 'css', 'main.css'), base.map((f) => read('public', 'css', f + '.css')).join('\n')); base.forEach((f) => rmSync(join(out, 'css', f + '.css')));
if (!c.signin) for (const f of ['signin.js', 'account.js']) rmSync(join(out, 'js', f));
const stamp = (url) => `${url}?v=${createHash('sha256').update(readFileSync(join(out, url))).digest('hex').slice(0, 8)}`;
const map = [];
for (const f of readdirSync(join(root, 'src', 'pages')).filter((f) => f.endsWith('.html'))) {
  const raw = read('src', 'pages', f), cut = raw.indexOf('-->'), m = JSON.parse(raw.slice(raw.indexOf('{'), cut)), path = m.path, home = path === '/';
  if (m.needs && !c[m.needs]) continue;
  const hide = m.noindex || !c.launch, here = c.url + path;
  const meta = [hide ? '<meta name="robots" content="noindex">' : '', m.private ? '<meta name="referrer" content="no-referrer">' : '', path === '/404.html' || m.private ? '' : `<link rel="canonical" href="${here}">`,
    m.private ? '' : `<meta property="og:type" content="website"><meta property="og:site_name" content="The Void"><meta property="og:title" content="${attr(m.title)}"><meta property="og:description" content="${attr(m.desc)}"><meta property="og:url" content="${here}"><meta property="og:image" content="${c.url}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`,
    '<link rel="icon" href="/mark.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-512.png">', ...[400, 500, 600].map((w) => `<link rel="preload" href="/fonts/instrument-sans-latin-${w}-normal.woff2" as="font" type="font/woff2" crossorigin>`),
    home && !hide ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'The Void Journal', applicationCategory: 'FinanceApplication', operatingSystem: 'Chrome on desktop', description: m.desc, url: here, ...(c.selling && { offers: [{ '@type': 'Offer', price: '20.00', priceCurrency: 'USD', name: 'Monthly' }, { '@type': 'Offer', price: '192.00', priceCurrency: 'USD', name: 'Yearly' }] }) })}</script>` : ''].filter(Boolean).join('\n');
  const head = [...(m.css || []).map((x) => `<link rel="stylesheet" href="${stamp('/css/' + x)}">`), m.head ? part(m.head) : '', ...['site.js', ...(m.js || [])].filter((x) => c.signin || x !== 'signin.js').map((x) => `<script defer src="${stamp('/js/' + x)}"></script>`)].filter(Boolean).join('\n');
  const body = raw.slice(cut + 3).trim().replace(/{{(_[\w.]+)}}/g, (_, x) => part(x));
  const values = { title: attr(m.title), desc: attr(m.desc), meta, head, symbols: part('_symbols.svg'), before: m.before ? part(m.before) : '', path, order: JSON.stringify(ORDER).replaceAll('"', "'"), nav: NAV.map((n) => item(n, path)).join(''), page: path === '/404.html' ? 'lost' : path.replaceAll('/', '') || 'index', here: HERE[path] || '',
    buy: m.private || path === '/account/' || path === '/affiliates/' ? '' : `<a class="buy" href="${home ? '#get' : '/pricing/'}"><span class="word">${c.selling || !c.launch ? 'Get Journal' : 'See price'} ·&nbsp;</span>$20<span class="word">&nbsp;a month</span></a>`, purchase, portal, portal_url: c.portal, api: c.api, store: c.store };
  let html = part('_page.html').replace('{{body}}', () => body); html = when(html).replace(/{{(\w+)}}/g, (x, k) => { if (!(k in values)) throw Error(`${f}: nothing for ${x}`); return values[k]; }).replace('/css/main.css"', () => stamp('/css/main.css') + '"');
  if (/{{|\.html"/.test(html.replaceAll('/404.html', ''))) throw Error(`${f}: something was left unfilled`);
  if (c.launch && (c.selling ? /Design preview|isn’t connected|[Nn]ot on sale yet/ : /Design preview|isn’t connected/).test(html)) throw Error(`${f}: preview words are still in the launch build`);
  const to = join(out, path.endsWith('.html') ? path : path + 'index.html'); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, html + '\n'); if (!m.noindex) map.push(here);
}
map.sort(); writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map((u) => `<url><loc>${u}</loc></url>\n`).join('')}</urlset>\n`);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${c.url}/sitemap.xml\n`);
// addresses of the old site that people, search engines or the Journal may still open
const MOVED = { '/journal': '/features/', '/demo': '/', '/changelog': '/whats-new/', '/setup': '/help/', '/terminal': '/', ...(c.signin ? {} : { '/account': '/signin/' }) };
writeFileSync(join(out, '_redirects'), Object.entries(MOVED).flatMap(([a, b]) => [`${a} ${b} 301`, `${a}/ ${b} 301`]).join('\n').replace(/(\/account\/? \/signin\/) 301/g, '$1 302') + '\n/admin https://void-bot.tjavon148.workers.dev/admin 302\n/admin/ https://void-bot.tjavon148.workers.dev/admin 302\n/go/* / 200\n');      // an affiliate's link shows Home under its own address, so Cloudflare counts how often it was opened
writeFileSync(join(out, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Content-Security-Policy: frame-ancestors 'self'\n/thanks/*\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer\n  Cache-Control: no-store\n${c.signin ? '/account/*\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer\n  Cache-Control: no-store\n' : ''}/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
const big = []; let total = 0; (function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else { const n = statSync(p).size; total += n; if (n > 25 * 1024 * 1024) big.push(e.name); } } })(out);
if (big.length) throw Error(`Too big for Cloudflare: ${big.join(', ')}`);
console.log(`built ${map.length} public pages, ${Math.round(total / 1048576)} MB · ${c.launch ? (c.selling ? 'LAUNCH build' : 'LIVE build, not selling yet') : 'preview build (hidden from search, launch is off)'} · checkout ${c.buy.month && c.buy.year ? 'connected' : 'not connected'}`);
