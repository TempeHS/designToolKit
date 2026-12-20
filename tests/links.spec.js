const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { ROOT, readLinks, isWeb } = require('../scripts/links');
const { build } = require('../scripts/build-link-check');

// Node drops a connection attempt after 250ms by default, which makes slow sites look dead.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

const links = readLinks();
const web = [...new Set(links.map((l) => l.url).filter(isWeb))];

// These are meant to ask for a sign-in. Any other link that does is no longer public.
const SIGN_IN_OK = /^https:\/\/(keep|drive|classroom)\.google\.com/;
const SIGN_IN_PAGE = /^https:\/\/(accounts\.google\.com|login\.microsoftonline\.com)\//;
// Say honestly that this is a link checker: more sites accept it than a pretend Chrome.
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; link-checker/1.0)',
  Accept: 'text/html,*/*',
  'Accept-Language': 'en-AU,en',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// YouTube answers 200 for deleted videos, so ask its oEmbed service instead.
function target(url) {
  const id = url.match(/youtube\.com\/(watch\?v=[\w-]+|playlist\?list=[\w-]+)/);
  return id ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/' + id[1])}` : url;
}

// "ok" = loaded, "dead" = definitely broken, "unconfirmed" = the site refuses automated visitors.
async function check(url) {
  const to = target(url);
  let result;
  // Spread the retries over about a minute, so a short network blip is not reported as a dead link.
  for (const wait of [0, 5000, 20000, 40000]) {
    await sleep(wait);
    try {
      const res = await fetch(to, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
      await res.body?.cancel();
      if (res.ok) {
        const lost = SIGN_IN_PAGE.test(res.url) && !SIGN_IN_OK.test(url);
        return { url, state: lost ? 'dead' : 'ok', why: lost ? 'now needs a sign-in' : '' };
      }
      const youtubeGone = to !== url && [400, 403, 404].includes(res.status);
      if ([404, 410].includes(res.status) || youtubeGone) return { url, state: 'dead', why: `HTTP ${res.status}` };
      if (res.status < 500) return { url, state: 'unconfirmed', why: `HTTP ${res.status}` };
      result = { url, state: 'dead', why: `HTTP ${res.status}` };
    } catch (e) {
      result = { url, state: 'dead', why: e.cause?.code || e.name };
    }
  }
  return result;
}

// One queue per site, so no site gets more than one request at a time; 16 sites at once.
async function checkAll(urls) {
  const sites = new Map();
  for (const u of urls) {
    const host = new URL(u).hostname;
    sites.set(host, [...(sites.get(host) || []), u]);
  }
  const queues = [...sites.values()].sort((a, b) => b.length - a.length);
  const results = [];
  await Promise.all(Array.from({ length: 16 }, async () => {
    for (let q; (q = queues.shift()); ) for (const u of q) results.push(await check(u));
  }));
  return results;
}

test('no dead web links', async () => {
  test.setTimeout(10 * 60 * 1000);
  expect(web.length).toBeGreaterThan(100);
  const results = await checkAll(web);
  const of = (s) => results.filter((r) => r.state === s);
  const show = (rs) => rs.map((r) => `  ${r.url} (${r.why})`).join('\n');
  console.log(`${results.length} links: ${of('ok').length} loaded, ${of('dead').length} dead, ${of('unconfirmed').length} refused the automated check`);
  if (of('unconfirmed').length) console.log(`Open these by hand, a script cannot confirm them:\n${show(of('unconfirmed'))}`);
  expect(results).toHaveLength(web.length);
  expect(of('dead'), `Dead links:\n${show(of('dead'))}`).toEqual([]);
});

test('every local file exists', () => {
  const local = links.map((l) => l.url).filter((u) => !isWeb(u));
  expect(local.length).toBeGreaterThan(0);
  const missing = local.filter((u) => !fs.existsSync(path.join(ROOT, decodeURIComponent(u.replace(/^\/designToolKit\//, '')))));
  expect(missing).toEqual([]);
});

test('no malformed links', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  expect(html.match(/<\s+href=|target=_blank"|(?<![-\w])target="(?!_blank|download)[^"]*"|\b(taget|taregt)=/g)).toBeNull();
  expect(links.filter((l) => !l.url)).toEqual([]);
  expect(links.filter((l) => l.tag === 'a')).toHaveLength(html.match(/<a\b/g).length);
});

test('link-check.html is up to date (npm run build:link-check)', () => {
  expect(fs.readFileSync(path.join(ROOT, 'link-check.html'), 'utf8') === build()).toBe(true);
});
