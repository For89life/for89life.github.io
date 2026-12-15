/* Загвар сонгогчийг БҮХ АЛХАМ дээр нь шалгана.
 *
 * Ердийн шалгалт хуудсыг ачаалсан хэвээр нь хардаг тул модал
 * цонхны дотор ордоггүй. Хэрэглэгч гурван алхам, үр дүн дөрвүүлэнд
 * нь байдаг учраас дөрвүүлэнг тусад нь хэмжинэ.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.GERELT_BASE || 'http://localhost:8741';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];

const browser = await chromium.launch();
let total = 0;

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'mn-MN' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
  await page.addStyleTag({ content:
    '.rv{opacity:1!important;transform:none!important;transition:none!important}' +
    '*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}' });

  await page.click('#findBtn');
  await page.waitForTimeout(150);

  const names = ['алхам 1', 'алхам 2', 'алхам 3', 'үр дүн'];
  let bad = 0;

  for (let i = 0; i < 4; i++) {
    if (i > 0) {
      // Алхам бүрт нэг сонголт хийж, бодит төлөвийг шалгана
      const box = ['#fo1', '#fo2', '#fo3'][i - 1];
      await page.click(`${box} .fopt`);
      await page.click('#fNext');
      await page.waitForTimeout(250);
    }
    const r = await new AxeBuilder({ page }).include('#findModal').withTags(TAGS).analyze();
    bad += r.violations.length;
    total += r.violations.length;
    if (r.violations.length) {
      console.log(`  ${names[i]}:`);
      for (const v of r.violations) {
        console.log(`    [${v.impact}] ${v.id} — ${v.nodes.length} элемент`);
        for (const n of v.nodes.slice(0, 3)) console.log(`        ${n.target.join(' ')}`);
      }
    }
  }

  const cards = await page.$$eval('#fRes .fcard', n => n.length);
  console.log(`${vp.name.padEnd(8)} карт:${cards} · зөрчил:${bad}`);
  await ctx.close();
}

await browser.close();
console.log(total === 0 ? 'ЦЭВЭР' : `НИЙТ ${total} зөрчил`);
process.exit(total === 0 ? 0 : 1);
