import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,800'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();

    const cookies = config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return {
        name: name.trim(),
        value: value.trim(),
        domain: '.amap.com',
        path: '/',
        secure: true
      };
    });

    await page.goto('https://www.amap.com/');
    await page.setCookie(...cookies);
    console.log('Cookie 已注入');

    // 刷新获取登录状态
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=17', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // 等待地图加载
    await new Promise(r => setTimeout(r, 8000));

    // 检查页面状态
    const info = await page.evaluate(() => {
      const bodyText = document.body?.innerText?.substring(0, 500) || '';
      const hasLoginBtn = bodyText.includes('登录');
      const mapEl = window.themap;

      return {
        title: document.title,
        bodyText,
        hasLoginBtn,
        hasMap: !!mapEl,
        mapCenter: mapEl ? { lng: mapEl.getCenter().lng, lat: mapEl.getCenter().lat, zoom: mapEl.getZoom() } : null
      };
    });

    console.log('页面信息:', JSON.stringify(info, null, 2));

    await page.screenshot({ path: 'amap_status.png', fullPage: false });
    console.log('截图已保存: amap_status.png');

    console.log('\n浏览器窗口已打开，请检查');
    await new Promise(r => setTimeout(r, 300000));

  } catch (e) {
    console.error('错误:', e.message);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
