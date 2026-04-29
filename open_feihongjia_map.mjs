import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: false, // 用可见模式
    args: ['--no-sandbox'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // 注入 Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 打开高德地图，先确保地图加载
    await page.goto('https://www.amap.com/', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 3000));

    // 等待地图容器出现
    await page.waitForSelector('.amap-container, #container, [class*="map-container"]', { timeout: 10000 });

    // 注入 marker 脚本
    const injectScript = `
      (function() {
        const lng = 116.569561;
        const lat = 29.359473;

        // 找到地图实例
        const map = window.themap || (window.AMap && window.AMap.__instances && window.AMap.__instances[Object.keys(window.AMap.__instances)[0]]);

        if (!map) {
          console.log('未找到地图实例');
          return;
        }

        // 设置中心点和缩放
        map.setCenter([lng, lat]);
        map.setZoom(16);

        // 创建 marker
        const marker = new AMap.Marker({
          position: new AMap.LngLat(lng, lat),
          title: '飞鸿家',
          anchor: 'bottom-center'
        });
        map.add(marker);

        // 创建 infoWindow
        const info = new AMap.InfoWindow({
          content: '<div style="padding:8px; font-weight:bold;">飞鸿家</div>',
          offset: new AMap.Pixel(0, -30)
        });
        info.open(map, [lng, lat]);

        console.log('Marker 已添加');
        return 'success';
      })();
    `;

    const result = await page.evaluate(injectScript);
    console.log('注入结果:', result);

    await new Promise(r => setTimeout(r, 3000));

    // 截图
    await page.screenshot({ path: 'amap_feihongjia.png', fullPage: false });
    console.log('截图已保存: amap_feihongjia.png');

  } catch (e) {
    console.error('错误:', e.message);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
