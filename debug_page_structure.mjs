import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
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
    await new Promise(r => setTimeout(r, 5000));

    // 获取页面 HTML 结构
    const html = await page.content();
    console.log('页面 HTML 长度:', html.length);

    // 检查是否有目标关键词
    const hasTarget = html.includes('炮兵团') || html.includes('370 团');
    console.log('HTML 中包含目标关键词:', hasTarget);

    // 获取所有可能的收藏项容器
    const structure = await page.evaluate(() => {
      const selectors = ['[class*="item"]', '[class*="card"]', '[class*="list"]', '[class*="fav"]', '[class*="collect"]'];
      const result = {};

      selectors.forEach(sel => {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          result[sel] = els.length;
          console.log(`选择器 "${sel}": ${els.length} 个元素`);
          els.forEach((el, i) => {
            if (i < 3) {
              console.log(`  - ${el.textContent?.trim().substring(0, 50)}...`);
            }
          });
        }
      });

      // 检查 iframe
      const iframes = document.querySelectorAll('iframe');
      console.log(`Iframe 数量：${iframes.length}`);

      return result;
    });

    console.log('页面结构:', structure);

  } finally {
    await browser.close();
  }
}

main().catch(console.error);