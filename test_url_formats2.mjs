import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    timeout: 60000
  });

  const lng = '116.569561';
  const lat = '29.359473';

  const urls = [
    `https://www.amap.com/#center=${lng},${lat}&zoom=16`,
    `https://www.amap.com/search?query=${lng},${lat}&coordinate=gcj02`,
    `https://uri.amap.com/marker?position=${lng},${lat}&coordinate=gcj02`,
    `https://www.amap.com/search/query=${lng},${lat}&type=0`,
    `https://ditu.amap.com/#center=${lng},${lat}&zoom=16`,
    `https://uri.amap.com/search?querylon=${lng}&querylat=${lat}&coordinate=gcj02&name=test`,
    `https://www.amap.com/search/detail?id=location%3A${lng}%2C${lat}`,
  ];

  for (const url of urls) {
    console.log(`\n=== 测试: ${url.substring(0, 80)}... ===`);

    try {
      const page = await browser.newPage();

      // 注入Cookie
      await page.setCookie(...config.amap.split(';').map(c => {
        const [name, value] = c.trim().split('=');
        return { name, value, domain: '.amap.com', path: '/', secure: true };
      }));

      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise(r => setTimeout(r, 3000));

      const title = await page.title();
      const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || '');
      const hasMarker = await page.evaluate(() => {
        // 检查是否有marker标记
        return document.querySelector('.amap-marker') !== null ||
               document.querySelector('.marker') !== null ||
               document.querySelectorAll('[class*="marker"]').length > 0;
      });

      console.log(`标题: ${title}`);
      console.log(`有Marker: ${hasMarker}`);
      console.log(`正文前200字: ${bodyText.substring(0, 200)}`);

      const slug = url.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 60);
      await page.screenshot({ path: `url_test2_${slug}.png`, fullPage: false });
      console.log(`截图: url_test2_${slug}.png`);

      await page.close();
    } catch (e) {
      console.log(`错误: ${e.message}`);
    }
  }

  await browser.close();
  console.log('\n✅ 测试完成');
}

main().catch(console.error);
