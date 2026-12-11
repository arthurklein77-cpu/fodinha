import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const portableURL = 'http://fodinha.test/';
if (process.env.PORTABLE === '1') {
  const html = await readFile(new URL('./Fodinha.html', import.meta.url), 'utf8');
  await page.route(portableURL, route => route.fulfill({ status: 200, contentType: 'text/html', body: html }));
}
if (process.env.OFFLINE === '1') await page.context().setOffline(true);
const networkRequests = [];
page.on('request', req => { if (/^https?:/.test(req.url())) networkRequests.push(req.url()); });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.clock.install();
await page.goto(process.env.PORTABLE === '1' ? portableURL : process.env.BASE_URL || 'http://localhost:3000');
await page.evaluate(() => document.fonts.ready);
await page.getByRole('button', { name: 'Como jogar' }).click();
assert.equal(await page.locator('#rules-dialog').evaluate(el => el.open), true);
await page.getByRole('button', { name: /Entendi/ }).click();
await page.locator('#secondWins').check();
await page.getByRole('button', { name: 'Volta para 1' }).click();
await page.reload();
assert.equal(await page.locator('#secondWins').isChecked(), true);
assert.match(await page.locator('[data-progression="reset"]').getAttribute('class'), /selected/);
await page.locator('#secondWins').uncheck();
await page.getByRole('button', { name: 'Desce até 1' }).click();
await page.locator('#start-game').click();
assert.equal(await page.locator('#human-hand .back').count(), 1);
assert.equal(await page.locator('#seats .face').count(), 5);
assert.equal(await page.locator('#human-hand [data-card]').count(), 0);
await page.screenshot({ path: '/workspace/fodinha/blind-round.png', fullPage: true, animations: 'disabled' });
await page.locator('[data-bid="0"]').click();
for (let elapsed = 0; elapsed < 35000 && !await page.locator('.taken-summary').count(); elapsed += 250) await page.clock.runFor(250);
assert.equal(await page.locator('.taken-summary').count(), 1);
assert.equal(await page.locator('#human-hand [data-card]').count(), 0, 'last blind card is played automatically');
assert.equal(await page.locator('#advance-trick').count(), 0, 'final hand settles automatically');
assert.equal(await page.locator('#advance-round').count(), 0, 'rounds advance without a button');
assert.equal(await page.locator('.played').count(), 6);
assert.equal(await page.locator('.deck-stack .back').count(), 1);
assert.equal(await page.locator('.manilha-note').count(), 0);
assert.equal(await page.locator('.card-skin').count() > 0, true);
const overlap = await page.evaluate(() => {
  const a=document.querySelector('.deck-stack').getBoundingClientRect();
  const b=document.querySelector('.deck-and-vira > .face').getBoundingClientRect();
  return Math.min(a.right,b.right)-Math.max(a.left,b.left);
});
assert.ok(overlap > 0, 'deck slightly overlaps the vira');
assert.equal(await page.locator('.deck-and-vira > .face').count(), 1);
for (const group of await page.locator('.round-tokens .token-group').all()) {
  const label = await group.getAttribute('aria-label');
  const expected = Number(label.match(/\d+/)[0]);
  assert.equal(await group.locator('.corn-kernel').count(), expected);
}
assert.equal(await page.locator('.won-tally .corn-kernel').count(), await page.locator('.played.winner').count());

await page.screenshot({ path: '/workspace/fodinha/trick.png', fullPage: true, animations: 'disabled' });
const expectedPenaltySummary = await page.locator('.result-chips > span').evaluateAll(chips => {
  const takers = chips.filter(el => el.querySelector('b').textContent.startsWith('+'));
  return takers.length ? takers.map(el => `${el.firstChild.textContent.trim()} tomou ${el.querySelector('b').textContent.slice(1)}`).join(', ') + '.' : 'Ninguém tomou nada.';
});
assert.equal(await page.locator('.taken-summary').innerText(), expectedPenaltySummary);
assert.equal(await page.locator('#seats .bid-stick').count(), 0);
await page.clock.runFor(3500);
assert.equal(await page.locator('#human-hand .face').count(), 2);
assert.equal(await page.locator('#seats .face').count(), 0);
assert.equal(await page.locator('#human-hand .back').count(), 0);
await page.clock.runFor(15000);
await page.setViewportSize({ width: 390, height: 844 });
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await page.screenshot({ path: '/workspace/fodinha/mobile-round.png', fullPage: true, animations: 'disabled' });
for (const width of [320, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height: 1000 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}`);
}
await page.setViewportSize({ width: 1440, height: 1050 });
let steps = 0, finished = false, sawElimination = false;
while (++steps < 1500) {
  assert.equal(await page.locator('#advance-trick').count(), 0, 'all hands advance automatically');
  assert.equal(await page.locator('#advance-round').count(), 0, 'all rounds advance automatically');
  if (await page.locator('#replay').count()) { finished = true; break; }
  if (await page.locator('.score-row.eliminated').count()) sawElimination = true;
  if (await page.locator('[data-bid]:enabled').count()) {
    await page.locator('[data-bid]:enabled').first().click();
  } else if (await page.locator('[data-card]').count()) {
    assert.ok(await page.locator('#human-hand .card').count() > 1, 'a forced last card never asks for a click');
    await page.locator('[data-card]').first().click();

  }
  await page.clock.runFor(15000);
}
assert.equal(finished, true, 'full UI game finishes');
assert.equal(sawElimination, true, 'UI presents eliminated seats');
await page.locator('#replay').click();
await page.locator('#confirm-new').click();
assert.equal(await page.locator('#start-game').count(), 1);
assert.equal(await page.locator('.score-row.eliminated').count(), 0);
assert.deepEqual(errors, []);
if (process.env.OFFLINE === '1') assert.ok(networkRequests.every(url => url === portableURL), 'portable file must make zero external asset requests');
await browser.close();
console.log(`Browser checks passed: settings persistence, dialogs, blind cards, open hands, ${steps} game steps, elimination, winner, restart, 5 viewport widths, no browser errors.`);
