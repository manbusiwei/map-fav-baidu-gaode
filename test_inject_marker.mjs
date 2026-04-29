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

    // 打开高德地图，中心对准坐标，zoom=17
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=17', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 3000));

    // 注入marker
    const result = await page.evaluate(() => {
      try {
        // 查找地图实例
        const instances = window.AMap && window.AMap.__instances;
        if (!instances) return { error: '未找到AMap实例' };

        const mapId = Object.keys(instances)[0];
        const map = instances[mapId];

        // 添加自定义marker
        const marker = new window.AMap.Marker({
          position: [116.569561, 29.359473],
          title: '飞鸿家',
          anchor: 'bottom-center'
        });

        map.add(marker);

        return {
          success: true,
          center: `${map.getCenter().lng}, ${map.getCenter().lat}`,
          zoom: map.getZoom()
        };
      } catch (e) {
        return { error: e.message, stack: e.stack };
      }
    });

    console.log('注入marker结果:', result);

    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: 'amap_with_marker.png', fullPage: false });
    console.log('截图已保存: amap_with_marker.png');

  } finally {
    await browser.close();
  }
}

main().catch(console.error);
