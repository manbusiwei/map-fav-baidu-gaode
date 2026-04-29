import puppeteer from 'puppeteer';

async function main() {
  const browser = await puppeteer.connect({
    browserURL: 'http://127.0.0.1:9222',
    defaultViewport: null
  });

  try {
    const page = await browser.newPage();

    // 打开高德地图
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=16', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 3000));

    // 注入 marker
    const result = await page.evaluate(() => {
      const lng = 116.569561;
      const lat = 29.359473;

      const map = window.themap;
      if (!map) return { error: 'themap not found' };

      map.setCenter([lng, lat]);
      map.setZoom(16);

      const marker = new AMap.Marker({
        position: [lng, lat],
        title: '飞鸿家',
        anchor: 'bottom-center'
      });
      map.add(marker);

      const info = new AMap.InfoWindow({
        content: '<div style="padding:8px; font-weight:bold;">📍 飞鸿家</div>',
        offset: new AMap.Pixel(0, -30)
      });
      info.open(map, [lng, lat]);

      return { success: true, center: map.getCenter() };
    });

    console.log('注入结果:', result);
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: 'amap_connected.png', fullPage: false });
    console.log('截图已保存');

  } catch (e) {
    console.error('错误:', e.message);
    console.log('\n请确保 Chrome 已启动 --remote-debugging-port=9222');
  }
}

main().catch(console.error);
