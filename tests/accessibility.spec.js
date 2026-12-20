const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

// All axe rules, WCAG A/AA and best practice, plus the WCAG 2.2 touch target rule that is off by default.
async function scan(page) {
  const r = await new AxeBuilder({ page }).options({ rules: { 'target-size': { enabled: true } } }).analyze();
  const brief = (vs) => vs.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target} ${n.html.slice(0, 120)}`));
  expect(r.passes.length).toBeGreaterThan(10);
  expect.soft(brief(r.violations), 'accessibility failures').toEqual([]);
  expect.soft(brief(r.incomplete), 'needs a person to check').toEqual([]);
}

const noSidewaysScroll = async (page) =>
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'page scrolls sideways').toBeLessThanOrEqual(0);

async function openToolkit(page, hash = '') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`index.html${hash}`);
  const summaries = page.locator('details.accordion-item > summary');
  // Without Bootstrap's CSS (for example a failed integrity check) the results would mean nothing.
  await expect(summaries.first()).toHaveCSS('display', 'flex');
  return summaries;
}

test('toolkit passes with every section closed', async ({ page }) => {
  await openToolkit(page);
  await expect(page.locator('details.accordion-item[open]')).toHaveCount(0);
  await scan(page);
  await noSidewaysScroll(page);
});

test('toolkit passes with each section open, using only the keyboard', async ({ page }) => {
  test.setTimeout(5 * 60 * 1000);
  const summaries = await openToolkit(page);
  const count = await summaries.count();
  expect(count).toBeGreaterThan(15);
  const names = await page.locator('details.accordion-item').evaluateAll((ds) => [...new Set(ds.map((d) => d.getAttribute('name')))]);
  expect(names, 'every section shares one name, so one opens at a time').toEqual(['toolkit']);
  for (let i = 0; i < count; i++) {
    const summary = summaries.nth(i);
    const section = page.locator('details.accordion-item').nth(i);
    const name = (await summary.innerText()).trim();
    await test.step(name, async () => {
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(section).toHaveAttribute('open', '');
      await expect(page.locator('details.accordion-item[open]'), 'only one section open').toHaveCount(1);
      await expect(summary).toBeInViewport();
      expect(page.url()).toMatch(new RegExp(`#${await section.getAttribute('id')}$`));
      expect.soft((await section.locator('.accordion-body').innerText()).trim(), `${name} is empty`).not.toBe('');
      await scan(page);
      await noSidewaysScroll(page);
    });
  }
  await summaries.last().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('details.accordion-item[open]')).toHaveCount(0);
});

test('a link to a section opens it', async ({ page }) => {
  await openToolkit(page, '#colour');
  await expect(page.locator('#colour')).toHaveAttribute('open', '');
  await expect(page.locator('#colour > summary')).toBeInViewport();
});

test('keyboard focus is always visible', async ({ page }) => {
  const summaries = await openToolkit(page);
  const total = (await summaries.count()) + 3; // two "Start here" links and "More Tools"
  const hidden = [];
  for (let i = 0; i < total; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement;
      const c = getComputedStyle(e);
      return { text: e.innerText, tag: e.tagName, ok: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 };
    });
    expect(['A', 'SUMMARY']).toContain(f.tag);
    if (!f.ok) hidden.push(f.text);
  }
  expect(hidden).toEqual([]);
});

test('link text makes sense on its own', async ({ page }) => {
  await openToolkit(page);
  const links = await page.locator('a').evaluateAll((as) => as.map((a) => ({ text: a.textContent.trim(), url: a.href })));
  expect(links.filter((l) => /^((click|read|see) )?(more |this )?(here|this|link|guide|more|page|)$/i.test(l.text))).toEqual([]);
  const seen = new Map();
  const clashes = links.filter((l) => seen.has(l.text) ? seen.get(l.text) !== l.url : !seen.set(l.text, l.url));
  expect(clashes, 'same text, different destination').toEqual([]);
});

test('filter checklist passes', async ({ page }) => {
  await page.goto('link-check.html');
  await scan(page);
  await noSidewaysScroll(page);
});
