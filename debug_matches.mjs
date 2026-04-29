import puppeteer from 'puppeteer';
import config from './config.js';
import { readFile } from 'node:fs/promises';

const normalize = s => s ? String(s).toLowerCase().replace(/[^\w 一 - 龥]/g, '').replace(/\s+/g, '') : '';

async function main() {
  const reportData = await readFile('./output/amap-import.report.json', 'utf8');
  const report = JSON.parse(reportData);
  const targets = report.success.map(item => ({
    name: normalize(item.name),
    addr: normalize(item.address).substring(0, 10)
  }));

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();
    await page.goto('https://www.amap.com/', { waitUntil: 'networkidle2', timeout: 30000 });

    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    await page.goto('https://www.amap.com/wangge/', { waitUntil: 'networkidle2', timeout: 30000 });

    const cookies = await page.cookies();
    const csrfCookie = cookies.find(c => c.name === 'x-csrf-token');
    const token = csrfCookie?.value || config.amapToken;

    const result = await page.evaluate(async (token) => {
      const res = await fetch('https://www.amap.com/service/fav/getFav?pgType=favorite&limit=500&offset=0&ver=', {
        headers: {
          'x-csrf-token': token,
          'Referer': 'https://www.amap.com/wangge/',
          'Origin': 'https://www.amap.com'
        },
        credentials: 'include'
      });
      const text = await res.text();
      const data = JSON.parse(text);
      return data.data?.items || [];
    }, token);

    // 检查炮兵团和教导队
    console.log('🔍 检查特定收藏项...\n');

    const targetNames = ['炮兵团', '教导队'];

    for (const targetName of targetNames) {
      const items = result.filter(item => {
        const name = item.data?.name || item.data?.custom_name || '';
        return name.includes(targetName);
      });

      console.log(`包含 "${targetName}" 的收藏项: ${items.length} 个`);

      for (const item of items) {
        const name = item.data?.name || item.data?.custom_name || '';
        const normalized = normalize(name);
        const targetNormalized = normalize(targetName);

        console.log(`  原始: '${name}'`);
        console.log(`  归一化: '${normalized}'`);
        console.log(`  目标归一化: '${targetNormalized}'`);
        console.log(`  包含检查: ${normalized.includes(targetNormalized)} | ${targetNormalized.includes(normalized)}`);
        console.log();
      }
    }

  } finally {
    await browser.close();
  }
}

main().catch(console.error);