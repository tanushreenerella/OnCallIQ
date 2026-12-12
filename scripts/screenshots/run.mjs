import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const serverDir = path.join(root, 'server');
const clientDir = path.join(root, 'client');
const outputDir = path.join(root, 'docs/screenshots');
const base = 'http://localhost:5173';
const api = 'http://localhost:5000';
const children = [];
let browser;
const log = (label, chunk) => { if (chunk?.length) process.stdout.write(`[${label}] ${chunk}`); };

async function waitFor(url, label, timeout = 90000) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
      last = new Error(`${label} returned ${response.status}`);
    } catch (error) { last = error; }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${label}: ${last}`);
}
function start(label, command, args, cwd) {
  const child = spawn(command, args, { cwd, env: process.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  child.stdout.on('data', (data) => log(label, data));
  child.stderr.on('data', (data) => log(`${label}:err`, data));
  child.on('exit', (code) => { if (code && code !== 0) console.error(`${label} exited with ${code}`); });
  return child;
}
async function pageTo(context, route) {
  const page = await context.newPage();
  await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' });
  return page;
}
async function snap(page, name, fullPage = false) {
  await page.screenshot({ path: path.join(outputDir, name), fullPage, animations: 'disabled' });
  console.log(`Saved docs/screenshots/${name}`);
}
async function login(context, email) {
  const page = await pageTo(context, '/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill('demo1234');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(`${base}/`, { timeout: 20000 });
  await page.locator('.oncall-now-label').waitFor({ timeout: 20000 });
  return page;
}
async function fillOverride(page, from, to, memberName = 'Alice') {
  const form = page.locator('form.override-form');
  await form.locator('select').nth(0).selectOption({ label: memberName });
  await form.locator('select').nth(1).selectOption('leave');
  await form.locator('input[type="datetime-local"]').nth(0).fill(from);
  await form.locator('input[type="datetime-local"]').nth(1).fill(to);
  await form.getByRole('button', { name: 'Add override' }).click();
}
function dateLocal(date) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T00:00`;
}

try {
  await mkdir(outputDir, { recursive: true });
  console.log('Reseeding the demo Platform team...');
  const seed = spawnSync(process.execPath, ['src/seed.js'], { cwd: serverDir, encoding: 'utf8', env: process.env, windowsHide: true });
  process.stdout.write(seed.stdout || '');
  process.stderr.write(seed.stderr || '');
  if (seed.status !== 0) throw new Error(`Demo seed failed with exit code ${seed.status}`);

  // Reuse an already running API on the configured port (common during local
  // review); otherwise start the planned child server and own its cleanup.
  let apiReady = false;
  try { await waitFor(`${api}/api/health`, 'API', 1500); apiReady = true; } catch {}
  if (!apiReady) start('server', process.execPath, ['src/server.js'], serverDir);
  // npm is installed as a Windows .cmd shim on this workspace, so invoke it
  // through cmd.exe while retaining the plan's `npm run dev` startup. Reuse a
  // reviewer's existing Vite process if the chosen dev URL is already live.
  let viteReady = false;
  try { await waitFor(base, 'Vite', 1500); viteReady = true; } catch {}
  if (!viteReady) start('vite', process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort'], clientDir);
  await Promise.all([waitFor(`${api}/api/health`, 'API'), waitFor(base, 'Vite')]);

  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let page = await pageTo(adminContext, '/login');
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  await snap(page, 'admin-01-login.png');
  await page.goto(`${base}/signup`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Create your team' }).waitFor();
  await snap(page, 'admin-02-signup.png');

  page = await login(adminContext, 'admin@oncalliq.demo');
  await snap(page, 'admin-03-overview.png', true);

  page = await pageTo(adminContext, '/schedule');
  await page.getByRole('heading', { name: 'Schedule' }).waitFor();
  await page.locator('form.override-form').waitFor();
  await snap(page, 'admin-04-schedule.png', true);

  page = await pageTo(adminContext, '/gaps');
  await page.getByRole('heading', { name: 'Gaps' }).waitFor();
  await page.getByText(/Fully covered\.|coverage gap/i).first().waitFor();
  await snap(page, 'admin-05-gaps.png', true);

  page = await pageTo(adminContext, '/simulator');
  await page.getByRole('heading', { name: 'Simulator' }).waitFor();
  await page.getByRole('button', { name: /Nobody responds/i }).click();
  await page.getByRole('heading', { name: 'Simulation results' }).waitFor();
  await page.getByText('Timeline').waitFor();
  await snap(page, 'admin-06-simulator-nobody-responds.png', true);

  page = await pageTo(adminContext, '/compare');
  await page.getByRole('heading', { name: 'Compare' }).waitFor();
  await page.getByRole('button', { name: 'Add alert', exact: true }).click();
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await page.locator('.compare-verdict').waitFor({ timeout: 30000 });
  await snap(page, 'admin-07-compare-verdict.png', true);

  page = await pageTo(adminContext, '/incidents');
  await page.getByRole('heading', { name: 'Incidents' }).waitFor();
  await page.getByRole('tab', { name: /Active/ }).waitFor();
  await snap(page, 'admin-08-incidents-active.png', true);
  await page.getByRole('tab', { name: /Resolved/ }).click();
  await page.locator('.resolved-summary').first().waitFor({ timeout: 20000 });
  await page.locator('.resolved-summary').first().click();
  await page.locator('.resolved-summary').first().waitFor();
  await snap(page, 'admin-09-incidents-resolved-expanded.png', true);

  page = await pageTo(adminContext, '/analytics');
  await page.getByRole('heading', { name: 'Analytics' }).waitFor();
  await snap(page, 'admin-10-analytics.png', true);
  page = await pageTo(adminContext, '/setup');
  await page.getByRole('heading', { name: 'Setup' }).waitFor();
  await snap(page, 'admin-11-setup.png', true);
  page = await pageTo(adminContext, '/members');
  await page.getByRole('heading', { name: 'Members' }).waitFor();
  await snap(page, 'admin-12-members.png', true);

  page = await pageTo(adminContext, '/schedule');
  await page.locator('form.override-form').waitFor();
  const today = new Date();
  const badFrom = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
  const badTo = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2);
  await fillOverride(page, dateLocal(badFrom), dateLocal(badTo));
  await page.getByText(/to must be after from/i).waitFor({ timeout: 15000 });
  await snap(page, 'admin-13-schedule-leave-validation-error.png', true);

  page = await pageTo(adminContext, '/schedule');
  await page.locator('form.override-form').waitFor();
  const gapIndex = 10;
  const timelineRows = page.locator('.timeline-row');
  let gapMember = 'Alice';
  for (let i = 0; i < await timelineRows.count(); i += 1) {
    const row = timelineRows.nth(i);
    if (await row.locator('.timeline-cell').nth(gapIndex).evaluate((el) => el.classList.contains('timeline-cell-oncall'))) {
      gapMember = (await row.locator('.timeline-row-label').innerText()).trim();
      break;
    }
  }
  const gapFrom = new Date(today.getFullYear(), today.getMonth(), today.getDate() + gapIndex, 12);
  const gapTo = new Date(today.getFullYear(), today.getMonth(), today.getDate() + gapIndex + 1, 12);
  const localDateTime = (date) => `${dateLocal(date).slice(0, 10)}T${String(date.getHours()).padStart(2, '0')}:00`;
  // This demo rotation has four available members, so a single leave is
  // covered by the next person. Add the other three leaves through the form;
  // the final leave is the one that visibly warns about the uncovered range.
  for (const memberName of ['Alice', 'Bob', 'Carol', 'Dave'].filter((name) => name !== gapMember)) {
    await fillOverride(page, localDateTime(gapFrom), localDateTime(gapTo), memberName);
    await page.waitForFunction(() => {
      const inputs = document.querySelectorAll('form.override-form input[type="datetime-local"]');
      return inputs.length === 2 && inputs[0].value === '' && inputs[1].value === '';
    }, { timeout: 15000 });
  }
  await fillOverride(page, localDateTime(gapFrom), localDateTime(gapTo), gapMember);
  try {
    await page.getByText('Saving this leave would open a coverage gap:').waitFor({ timeout: 4000 });
  } catch {
    // If the final leave was saved without showing its warning, a repeat UI
    // submission against the now-uncovered interval makes the warning visible.
    page = await pageTo(adminContext, '/schedule');
    await page.locator('form.override-form').waitFor();
    await fillOverride(page, localDateTime(gapFrom), localDateTime(gapTo), gapMember);
    await page.getByText('Saving this leave would open a coverage gap:').waitFor({ timeout: 20000 });
  }
  await snap(page, 'admin-14-schedule-gap-warning.png', true);
  await adminContext.close();

  const engineerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await login(engineerContext, 'bob@oncalliq.demo');
  await page.getByText('My next shifts').waitFor({ timeout: 20000 });
  await snap(page, 'engineer-01-overview.png', true);
  page = await pageTo(engineerContext, '/analytics');
  await page.getByRole('heading', { name: /Analytics|My workload/ }).waitFor({ timeout: 20000 });
  await page.locator('.analytics-stats').first().waitFor({ timeout: 20000 });
  await snap(page, 'engineer-02-analytics.png', true);
  await engineerContext.close();
  console.log('Screenshot run complete.');
} finally {
  if (browser) await browser.close().catch(() => {});
  for (const child of children.reverse()) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  await sleep(1000);
  for (const child of children) {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
}
