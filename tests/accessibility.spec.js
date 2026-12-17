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

async function openToolkit(page) {
  await page.goto('index.html');
  // Without Bootstrap the sections never hide or open and the results would mean nothing.
  expect(await page.evaluate(() => typeof window.jQuery?.fn.collapse)).toBe('function');
  await expect(page.locator('.collapse').first()).toBeHidden();
  return page.locator('#accordionExample button[data-toggle="collapse"]');
}

test('toolkit passes with every section closed', async ({ page }) => {
  await openToolkit(page);
  await scan(page);
  await noSidewaysScroll(page);
});

test('toolkit passes with each section open, using only the keyboard', async ({ page }) => {
  test.setTimeout(5 * 60 * 1000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const buttons = await openToolkit(page);
  const count = await buttons.count();
  expect(count).toBeGreaterThan(15);
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i);
    const name = (await button.innerText()).trim();
    await test.step(name, async () => {
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      const id = await button.getAttribute('aria-controls');
      expect(`#${id}`).toBe(await button.getAttribute('data-target'));
      const panel = page.locator(`[id="${id}"]`);
      await expect(panel).toHaveCount(1);
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(panel).toHaveClass(/\bcollapse show\b/);
      await expect(page.locator('.collapsing')).toHaveCount(0);
      expect.soft((await panel.innerText()).trim(), `${name} is empty`).not.toBe('');
      await scan(page);
      await noSidewaysScroll(page);
    });
  }
});

test('keyboard focus is always visible', async ({ page }) => {
  const buttons = await openToolkit(page);
  const total = (await buttons.count()) + 3; // two "Start here" links and "More Tools"
  const hidden = [];
  for (let i = 0; i < total; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement;
      const c = getComputedStyle(e);
      return { text: e.innerText, tag: e.tagName, ok: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 };
    });
    expect(['A', 'BUTTON']).toContain(f.tag);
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
