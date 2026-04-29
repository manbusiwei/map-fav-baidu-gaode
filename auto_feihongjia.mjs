import puppeteer from 'puppeteer';

async function main() {
  console.log('正在连接 Chrome (端口 9222)...');

  try {
    const browser = await puppeteer.connect({
      browserURL: 'http://127.0.0.1:9222'
    });

    console.log('✅ 已连接 Chrome');

    // 找到或创建高德地图标签页
    const pages = await browser.pages();
    let page = pages.find(p => p.url().includes('amap.com'));

    if (!page) {
      console.log('创建新标签页打开高德地图...');
      page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
    }

    // 打开高德地图
    console.log('正在打开高德地图...');
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=16', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 3000));

    // 注入 marker
    console.log('正在注入 marker...');
    const result = await page.evaluate(() => {
      const lng = 116.569561;
      const lat = 29.359473;

      const map = window.themap || (window.AMap && Object.values(window.AMap.__instances || {})[0]);
      if (!map) return { error: '未找到地图实例' };

      map.setCenter([lng, lat]);
      map.setZoom(16);

      const marker = new AMap.Marker({
        position: [lng, lat],
        title: '飞鸿家',
        anchor: 'bottom-center'
      });
      map.add(marker);

      const info = new AMap.InfoWindow({
        content: '<div style="padding:8px; font-weight:bold; font-size:14px;">📍 飞鸿家</div>',
        offset: new AMap.Pixel(0, -30)
      });
      info.open(map, [lng, lat]);

      return {
        success: true,
        center: { lng: map.getCenter().lng, lat: map.getCenter().lat },
        zoom: map.getZoom()
      };
    });

    console.log('注入结果:', result);

    await new Promise(r => setTimeout(r, 2000));

    // 截图
    await page.screenshot({ path: 'amap_feihongjia_final.png', fullPage: false });
    console.log('✅ 截图已保存：amap_feihongjia_final.png');
    console.log('请在 Chrome 中查看标签页');

  } catch (e) {
    console.error('错误:', e.message);
    console.log('\n请确保 Chrome 已用 --remote-debugging-port=9222 启动');
  }
}

main().catch(console.error);
