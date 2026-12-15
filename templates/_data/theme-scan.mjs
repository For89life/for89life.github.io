/* Загвар бүрийн ЖИНХЭНЭ дэвсгэр өнгийг хэмжинэ.
 *
 * Шошгон дахь «Цайвар/Харанхуй» үг бодит байдалтай үргэлж
 * таардаггүй (Эгнээ «Цайвар» гэж бичигдсэн атлаа бараан, Заал
 * «Харанхуй» гэж бичигдсэн атлаа цайвар). Картын градиент бол
 * нүүрний чимэглэл болохоос загварын өнгө биш.
 *
 * Иймээс хуудсыг нь ачаалж, body-гийн тооцоолсон дэвсгэрийг
 * уншина. Үр дүн нь templates/_data/themes.json.
 *
 * Ажиллуулах: node templates/_data/theme-scan.mjs
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE = process.env.GERELT_BASE || 'http://localhost:8741';
const ROOT = path.resolve('templates');
const OUT = path.join(ROOT, '_data', 'themes.json');

function lum(css) {
  const n = css.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
  const [r, g, b] = n.map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const cats = fs.readdirSync(ROOT)
  .filter(d => !d.startsWith('_') && fs.statSync(path.join(ROOT, d)).isDirectory());

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();

const out = {};
let n = 0;

for (const cat of cats.sort()) {
  for (const f of fs.readdirSync(path.join(ROOT, cat)).sort()) {
    if (!f.endsWith('.html') || f === 'index.html') continue;
    const slug = f.slice(0, -5);
    await page.goto(`${BASE}/templates/${cat}/${f}`, { waitUntil: 'load' });

    const bg = await page.evaluate(() => {
      // body ил тод байж болно — ээжүүд рүү нь өгсөнө
      let el = document.body;
      while (el) {
        const c = getComputedStyle(el).backgroundColor;
        if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c;
        el = el.parentElement;
      }
      return 'rgb(255,255,255)';
    });

    const L = lum(bg);
    out[`${cat}/${slug}`] = { bg, lum: +L.toFixed(3), dark: L < 0.2 };
    n++;
  }
}

await browser.close();
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');

const dark = Object.values(out).filter(v => v.dark).length;
console.log(`${n} загвар шалгав · харанхуй ${dark} · цайвар ${n - dark}`);
console.log(`бичив: ${path.relative(process.cwd(), OUT)}`);
