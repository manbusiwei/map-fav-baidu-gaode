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

    // 注入Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 方法1: 直接在搜索框输入坐标
    await page.goto('https://www.amap.com/', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));

    // 找到搜索框并输入坐标
    const searchInput = await page.$('input.search-input, input[type="text"], #searchInput');
    if (searchInput) {
      await searchInput.click();
      await searchInput.type('116.569561,29.359473');
      await page.keyboard.press('Enter');
      await new Promise(r => setTimeout(r, 5000));

      const title = await page.title();
      const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || '');
      console.log('搜索后标题:', title);
      console.log('正文:', bodyText.substring(0, 300));
      await page.screenshot({ path: 'amap_search_coords.png', fullPage: false });
      console.log('截图: amap_search_coords.png');
    } else {
      console.log('未找到搜索框');
    }

  } finally {
    await browser.close();
  }
}

main().catch(console.error);
