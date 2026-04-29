import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  console.log('正在启动浏览器...');

  const browser = await puppeteer.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // 注入 Cookie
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

    await page.setCookie(...cookies);

    // 打开高德地图 - 直接访问 URL 让高德自己处理坐标
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=17', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    console.log('等待地图加载...');
    await new Promise(r => setTimeout(r, 5000));

    // 截图
    await page.screenshot({ path: 'amap_feihongjia_final.png', fullPage: false });
    console.log('截图已保存：amap_feihongjia_final.png');

    // 获取当前地图中心
    const centerInfo = await page.evaluate(() => {
      const map = window.themap;
      if (!map) return { error: 'no map' };
      return {
        center: map.getCenter(),
        zoom: map.getZoom()
      };
    });

    console.log('地图中心:', centerInfo);
    console.log('\n✅ 浏览器窗口已打开，请检查位置是否正确');

  } catch (e) {
    console.error('错误:', e.message);
  }
}

main().catch(console.error);
