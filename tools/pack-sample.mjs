// Second half of tools/record-sample.mjs: turns the recording into the small files the site serves from public/sample.
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const out = join(import.meta.dirname, '..', 'public', 'sample'), r = JSON.parse(readFileSync(process.env.RAW)), { states } = r;
const { facts, ticked, barLarge, ...screens } = states, chunk = (k) => (/^(.):(dash|day)/.test(k) ? 'dash-' + k[0] : /^(.):trade/.test(k) ? 'trades-' + k[0] : 'core'), files = {};
for (const [k, html] of Object.entries(screens)) (files[chunk(k)] ??= {})[k] = html;
const version = createHash('sha256'); let total = 0;
for (const [name, set] of Object.entries(files)) {
  const t = [], at = new Map(), s = {};    // screens share most of their pieces, so each piece is stored once
  for (const [k, html] of Object.entries(set)) s[k] = html.split(/(?=<svg)|(?<=<\/svg>)|(?=<div class="(?:card|stat|tbar|acard|page-head)[ "])|(?=<tr )|(?=<div role="listitem")/).map((x) => { if (!at.has(x)) { at.set(x, t.length); t.push(x); } return at.get(x); });
  const text = JSON.stringify({ t, s, ...(name === 'core' ? { facts } : {}) }); writeFileSync(join(out, name + '.json'), text); version.update(text); total += text.length; console.log(name, Object.keys(s).length, 'screens', Math.round(text.length / 1024) + ' KB');
}
// styles: only the rules these screens and the player use
const everything = Object.values(states).filter((x) => typeof x === 'string').join('') + r.shell;
const used = new Set('mo draw drawing toast info-tip tooltip tip-t tip-r on open cmenu cm-i cm-sep scrim kp-scrim win loss warn good bad idle none done'.split(' ')), ids = new Set('app bg toasts overlayRoot view'.split(' '));
for (const m of everything.matchAll(/class="([^"]*)"/g)) for (const n of m[1].split(/\s+/)) used.add(n);
for (const m of everything.matchAll(/ id="([^"]*)"/g)) ids.add(m[1]);
const x0 = (sel) => sel.replace(/:not\([^)]*\)/g, '');
const wanted = (sel) => { const x = sel.replace(/:(is|where|not|has)\((?:[^()]|\([^()]*\))*\)/g, '').replace(/\[[^\]]*\]/g, ''); return [...x.matchAll(/\.([a-zA-Z_][\w-]*)/g)].every((m) => used.has(m[1])) && [...x.matchAll(/#([\w-]+)/g)].every((m) => ids.has(m[1])) && (/onyx/.test(x0(sel)) || !/data-(theme|preset)="?(light|ivory|paper|void|midnight|graphite)/.test(x0(sel))); };
const commas = (x) => { const o = ['']; let d = 0; for (const ch of x) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) o.push(''); else o[o.length - 1] += ch; } return o; };
function trim(css) {
  let o = '', i = 0; css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  while (i < css.length) {
    const open = css.indexOf('{', i); if (open < 0) break; let d = 1, j = open + 1; for (; d && j < css.length; j++) d += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0;
    const head = css.slice(i, open).trim(), body = css.slice(open + 1, j - 1); i = j;
    if (/^@font-face/.test(head)) continue;
    if (/^@(media|container|supports)/.test(head)) { const inner = trim(body); if (inner) o += `${head}{${inner}}\n`; continue; }
    if (head[0] === '@') { o += `${head}{${body.replace(/\s+/g, ' ')}}\n`; continue; }
    const keep = commas(head).filter(wanted); if (keep.length) o += `${keep.map((x) => x.trim()).join(',')}{${body.trim().replace(/\s+/g, ' ')}}\n`;
  }
  return o;
}
const css = '@font-face{font-family:"Instrument Sans";src:url(/fonts/InstrumentSans.woff2) format("woff2");font-weight:400 700;font-display:swap}\n' + trim(r.css) + '[hidden]{display:none!important}\n'; writeFileSync(join(out, 'sample.css'), css);
version.update(css).update(readFileSync(join(out, 'player.js')));
const v = version.digest('hex').slice(0, 10), rooms = [...states.accounts.matchAll(/(\$[\d,]+)\.\d\d room/g)].map((m) => m[1]), weeks = Object.keys(states).filter((k) => k.startsWith('week/')).map((k) => k.slice(5)), esc = (x) => JSON.stringify(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
if (rooms.length !== 4 || !weeks.length || facts.length !== 110) throw Error('the recording is not complete');
const icon = (html) => { const m = html.split('<button').find((b) => /Back to normal|Make larger/.test(b)); return m.slice(m.indexOf('>') + 1, m.indexOf('</button>')); };
const shell = r.shell.replace('<div id="app"', `<div id="app" data-v="${v}" data-rooms="${esc(rooms)}" data-weeks="${esc(weeks)}"`).replace(/data:image\/svg\+xml;base64,[^"]+/, '/mark.svg').replace('<div class="shell">', '<div class="shell"><canvas id="bg" aria-hidden="true"></canvas>').replace(/(<main class="view" id="view">)<\/main>/, (_, m) => m + states.accounts + '</main>').replaceAll('Open in its own tab', 'Expand sample Journal');
writeFileSync(join(out, 'index.html'), `<!doctype html>
<html ${r.html}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>The Void · Sample Journal</title>
<link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="sample.css?v=${v}">
</head>
<body>
${shell}
<div id="toasts" role="status"></div>
<div id="overlayRoot"></div>
<template id="grow">${icon(r.shell)}</template><template id="shrink">${icon(barLarge)}</template>
<script src="player.js?v=${v}"></script>
</body>
</html>
`);
console.log('rooms', rooms.join(' '), '| weeks', weeks.join(', '), '| styles', Math.round(css.length / 1024) + ' of ' + Math.round(r.css.length / 1024) + ' KB | data', Math.round(total / 1024) + ' KB');
