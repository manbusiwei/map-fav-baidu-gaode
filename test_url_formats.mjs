import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox'],
    timeout: 60000
  });

  const lng = '116.569561';
  const lat = '29.359473';

  const urls = [
    `https://www.amap.com/#center=${lng},${lat}&zoom=16`,
    `https://ditu.amap.com/#center=${lng},${lat}&zoom=16`,
    `https://www.amap.com/search?query=${lng},${lat}`,
    `https://ditu.amap.com/search?query=${lng},${lat}`,
    `https://uri.amap.com/marker?position=${lng},${lat}&coordinate=gcj02`,
    `https://www.amap.com/direction?lat=${lat}&lon=${lng}&name=test`,
  ];

  for (const url of urls) {
    console.log(`\n=== 测试: ${url} ===`);

    try {
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

      // 等待一下让地图渲染
      await new Promise(r => setTimeout(r, 3000));

      // 获取页面标题和内容关键词
      const title = await page.title();
      const info = await page.evaluate(() => {
        const html = document.body?.innerHTML?.slice(0, 2000) || '';
        return {
          hasMap: html.includes('map') || html.includes('Map'),
          hasMarker: html.includes('marker'),
          urlContainsCoords: html.includes('116.569') || html.includes('29.359'),
          bodyText: document.body?.innerText?.slice(0, 300) || ''
        };
      });

      console.log(`标题: ${title}`);
      console.log(`包含地图: ${info.hasMap}`);
      console.log(`body前100字: ${info.bodyText.substring(0, 100)}`);

      // 截图
      const slug = url.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 50);
      await page.screenshot({ path: `url_test_${slug}.png`, fullPage: false });
      console.log(`截图已保存: url_test_${slug}.png`);

      await page.close();
    } catch (e) {
      console.log(`错误: ${e.message}`);
    }
  }

  await browser.close();
  console.log('\n✅ 测试完成');
}

main().catch(console.error);