import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    timeout: 60000
  });

  const lng = 116.569561;
  const lat = 29.359473;

  try {
    const page = await browser.newPage();

    // 注入Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 打开高德地图
    await page.goto(`https://www.amap.com/#center=${lng},${lat}&zoom=16`, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // 等待地图加载
    await new Promise(r => setTimeout(r, 3000));

    // 用高德地图JS API在指定坐标添加标记
    const result = await page.evaluate(async (lng, lat) => {
      try {
        // 加载高德地图JS API
        const AMap = window.AMap;
        if (!AMap) return { error: 'AMap未加载' };

        // 创建标记
        const marker = new AMap.Marker({
          position: [lng, lat],
          title: '飞鸿家'
        });

        // 添加到地图
        // 获取地图实例
        const mapContainer = document.querySelector('#map-container');
        if (!mapContainer) return { error: '找不到地图容器' };

        // 尝试通过AMap实例添加marker
        const maps = AMap.__instances || {};
        const mapId = Object.keys(maps)[0];
        if (!mapId) return { error: '找不到地图实例' };

        const map = maps[mapId];
        map.add(marker);
        map.setCenter([lng, lat]);
        map.setZoom(16);

        return {
          success: true,
          center: map.getCenter(),
          zoom: map.getZoom()
        };
      } catch (e) {
        return { error: e.message };
      }
    }, lng, lat);

    console.log('标记结果:', result);

    await new Promise(r => setTimeout(r, 2000));

    // 截图
    await page.screenshot({ path: 'amap_marker_test.png', fullPage: false });
    console.log('截图已保存: amap_marker_test.png');

    // 同时打开开发者工具看坐标
    const coordText = await page.evaluate(() => {
      // 尝试获取地图显示的中心坐标
      const AMap = window.AMap;
      if (AMap && AMap.__instances) {
        const mapId = Object.keys(AMap.__instances)[0];
        if (AMap.__instances[mapId]) {
          const center = AMap.__instances[mapId].getCenter();
          return `中心坐标: ${center.lng}, ${center.lat}`;
        }
      }
      return '无法获取地图实例';
    });
    console.log(coordText);

  } finally {
    await browser.close();
  }
}

main().catch(console.error);
