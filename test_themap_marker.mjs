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

    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=17', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 3000));

    // 用themap注入marker
    const result = await page.evaluate(() => {
      try {
        const map = window.themap;
        if (!map) return { error: 'themap不存在' };

        // 使用高德JS API创建marker
        const marker = new AMap.Marker({
          position: new AMap.LngLat(116.569561, 29.359473),
          title: '飞鸿家',
          anchor: 'bottom-center'
        });

        map.add(marker);
        map.setCenter([116.569561, 29.359473]);
        map.setZoom(17);

        // 添加文字标签
        const text = new AMap.Text({
          text: '飞鸿家',
          position: [116.569561, 29.359473],
          offset: [0, -30],
          style: {
            'background-color': '#ff0000',
            'color': '#fff',
            'border': 'none',
            'border-radius': '4px',
            'padding': '4px 8px',
            'font-size': '14px'
          }
        });
        map.add(text);

        return {
          success: true,
          center: `${map.getCenter().lng}, ${map.getCenter().lat}`,
          zoom: map.getZoom()
        };
      } catch (e) {
        return { error: e.message, stack: e.stack };
      }
    });

    console.log('注入结果:', result);

    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: 'amap_marker_final.png', fullPage: false });
    console.log('截图已保存: amap_marker_final.png');

    // 查看标记元素是否存在
    const markers = await page.evaluate(() => {
      const allMarkers = document.querySelectorAll('[class*="marker"]');
      return {
        count: allMarkers.length,
        classes: Array.from(allMarkers).slice(0, 5).map(m => m.className?.slice(0, 50))
      };
    });
    console.log('Marker元素:', markers);

  } finally {
    await browser.close();
  }
}

main().catch(console.error);
