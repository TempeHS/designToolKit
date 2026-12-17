// Rebuilds link-check.html from index.html. Run: npm run build:link-check
const fs = require('fs');
const path = require('path');
const { ROOT, readLinks, isWeb, rootOf } = require('./links');

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function build() {
  const roots = new Map();
  const add = (root, text, url, section) => {
    if (!roots.has(root)) roots.set(root, new Map());
    if (!roots.get(root).has(text)) roots.get(root).set(text, { url, section });
  };
  for (const l of readLinks().filter((l) => isWeb(l.url)))
    add(rootOf(l.url), l.tag === 'a' ? l.text : 'Needed for this site to display and open its menus', l.url, l.section);
  add('https://login.microsoftonline.com/', 'School sign-in for Google Drive and Classroom', 'https://login.microsoftonline.com/', '');
  add('https://accounts.google.com/', 'Google sign-in', 'https://accounts.google.com/', '');

  const key = (r) => new URL(r).hostname.replace(/^www\./, '');
  const sorted = [...roots].sort(([a], [b]) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  const rows = sorted.map(([root, uses], i) => {
    const used = [...uses].map(([t, u]) => `<li><a href="${esc(u.url)}" target="_blank">${esc(t)}</a>${u.section ? ` <small>(${esc(u.section)})</small>` : ''}</li>`).join('');
    const box = (s) => `<td class="c"><label><input type="checkbox" aria-label="${esc(root)} ${s}"></label></td>`;
    return `<tr><td>${i + 1}</td><th scope="row"><a href="${esc(root)}" target="_blank">${esc(root)}</a></th><td><ul>${used}</ul></td>${box('works')}${box('blocked')}</tr>`;
  });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Design Toolkit: internet filter check</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#111;background:#fff}
table{border-collapse:collapse;width:100%}
th,td{border:1px solid #767676;padding:.4rem .6rem;text-align:left;vertical-align:top;overflow-wrap:anywhere}
thead th{background:#eee;overflow-wrap:normal}
tbody th{font-weight:400}
ul{list-style:none;margin:0;padding:0}
li{padding:.15rem 0}
.c{text-align:center}
.c label{display:block;padding:.25rem}
.c input{width:1.5rem;height:1.5rem;margin:0}
a{color:#0b4fb3}
a:focus-visible,input:focus-visible{outline:3px solid #0b57d0;outline-offset:2px}
small{color:#444}
@media (max-width:600px){body{padding:0 .25rem;font-size:14px}th,td{padding:.2rem}tr>:first-child{display:none}thead th{font-size:11px}}
@media print{body{margin:0;font-size:11px}}
</style>
</head>
<body>
<main>
<h1>Design Toolkit: internet filter check</h1>
<p>${sorted.length} root addresses used by the <a href="index.html">Design Toolkit</a>. On the school network, signed in as a student if possible, open each root link and tick the result. Some roots show a sign-in or plain page; that still means the filter lets them through. If a root works, also try the pages listed beside it.</p>
<p>Ticks are not saved. Print the page to keep a record.</p>
<table>
<thead><tr><th scope="col">No.</th><th scope="col">Root link</th><th scope="col">Used for</th><th scope="col">Works</th><th scope="col">Blocked</th></tr></thead>
<tbody>
${rows.join('\n')}
</tbody>
</table>
</main>
</body>
</html>
`;
}

module.exports = { build };
if (require.main === module) {
  fs.writeFileSync(path.join(ROOT, 'link-check.html'), build());
  console.log('link-check.html rebuilt');
}
