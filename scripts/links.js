// Reads every link out of index.html. Shared by the tests and the checklist builder.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const decode = (t) =>
  t.replace(/&#(\d+);?/g, (_, n) => String.fromCharCode(n))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function readLinks(file = 'index.html') {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const links = [];
  let section = '';
  const re = /<summary[^>]*>([\s\S]*?)<\/summary>|<(footer)|<(a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]*)"[^>]*>(?:([\s\S]*?)<\/a>)?/g;
  // Anchors need their text; other tags must not swallow the text up to the next </a>.
  for (const m of html.replace(/(<(?:link|script|img)\b[^>]*>)/g, '$1</a>').matchAll(re)) {
    if (m[1] !== undefined) section = decode(m[1].replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, '')).trim();
    else if (m[2]) section = '';
    else links.push({ tag: m[3], url: decode(m[4]).trim(), text: decode((m[5] || '').replace(/<[^>]+>/g, '')).trim(), section });
  }
  return links;
}

const isWeb = (url) => /^https?:/.test(url);

function rootOf(url) {
  const u = new URL(url);
  // A bare *.github.io address is often a 404, so use the project's own folder.
  return u.hostname.endsWith('.github.io') ? `${u.origin}/${u.pathname.split('/')[1]}/` : `${u.origin}/`;
}

module.exports = { ROOT, readLinks, isWeb, rootOf };
