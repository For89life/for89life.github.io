/* Админ панелыг НЭВТЭРСЭН төлөвт нь axe-ээр шалгана.
 *
 * Ердийн a11y шалгалт хуудсыг ачаалсан хэвээр нь хардаг тул
 * модал цонхны дотор хэзээ ч ордоггүй. Эзэн нь тэр төлөвт
 * ажилладаг учраас тусад нь хэмжинэ.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.GERELT_BASE || 'http://localhost:8741';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];

// Apps Script байхгүй тул хариуг нь дуурайна
const ROWS = [
  { row: 4, date: '2026-12-15 09:12', name: 'Б.Болд', phone: '99112233', email: '',
    pkg: 'Бизнес багц', service: 'QPay', budget: '2.5–3.5сая',
    message: 'тайлбар', referrer: 'Facebook', status: 'Шинэ' },
  { row: 3, date: '2026-12-14 16:40', name: 'Ц.Сараа', phone: '', email: 's@mail.mn',
    pkg: 'Энгийн', service: 'Веб', budget: '0.5–1.5сая',
    message: '', referrer: 'Google', status: 'Гэрээ хийсэн' },
];

const browser = await chromium.launch();
let total = 0;

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'mn-MN' });
  const page = await ctx.newPage();

  await page.route('**/script.google.com/**', r =>
    r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ ok: true, total: 2, url: 'https://docs.google.com/d/X', rows: ROWS }) }));

  await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
  await page.addStyleTag({ content:
    '.rv{opacity:1!important;transform:none!important;transition:none!important}' +
    '*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}' });

  // 1. Нэвтрэх дэлгэц
  await page.evaluate(() => { FORM.sheet = 'https://script.google.com/macros/s/X/exec'; openAdmin(); });
  await page.waitForTimeout(150);
  const login = await new AxeBuilder({ page }).include('#adminBg').withTags(TAGS).analyze();

  // 2. Самбар
  await page.fill('#aP', 'zov');
  await page.click('#aLogin .btn.dark');
  await page.waitForSelector('#messagesBody tr td', { timeout: 5000 });
  const dash = await new AxeBuilder({ page }).include('#adminBg').withTags(TAGS).analyze();

  const rows = await page.$$eval('#messagesBody tr', n => n.length);
  const n = login.violations.length + dash.violations.length;
  total += n;
  console.log(`${vp.name.padEnd(8)} мөр:${rows} · нэвтрэх:${login.violations.length} · самбар:${dash.violations.length}`);
  for (const v of [...login.violations, ...dash.violations]) {
    console.log(`  [${v.impact}] ${v.id} — ${v.nodes.length} элемент`);
    for (const node of v.nodes.slice(0, 3)) console.log(`      ${node.target.join(' ')}`);
  }
  await ctx.close();
}

await browser.close();
console.log(total === 0 ? 'ЦЭВЭР' : `НИЙТ ${total} зөрчил`);
process.exit(total === 0 ? 0 : 1);
