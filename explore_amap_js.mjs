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

    // 探测高德地图的JS结构
    const result = await page.evaluate(() => {
      const info = {
        hasAMap: !!window.AMap,
        AMapType: typeof window.AMap,
        AMapKeys: window.AMap ? Object.keys(window.AMap).slice(0, 20) : [],
        windowKeys: Object.keys(window).filter(k => k.toLowerCase().includes('map') || k.toLowerCase().includes('amap')).slice(0, 20),
      };

      // 尝试查找map容器
      const mapContainer = document.querySelector('[class*="map"]');
      if (mapContainer) {
        info.mapContainerTag = mapContainer.tagName;
        info.mapContainerId = mapContainer.id;
        info.mapContainerClass = mapContainer.className?.slice(0, 100);
      }

      // 尝试通过__vue__或其他方式找到实例
      const body = document.body;
      info.hasVue = !!body.__vue__;

      // 查找所有script中的map相关引用
      const scripts = Array.from(document.querySelectorAll('script'));
      info.scriptCount = scripts.length;

      return info;
    });

    console.log('高德地图JS结构探测结果:');
    console.log(JSON.stringify(result, null, 2));

    // 查看页面加载的JS文件
    const scripts = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('script[src]'))
        .map(s => s.src)
        .filter(r => r.includes('amap') || r.includes('map'))
        .slice(0, 10);
    });
    console.log('\n地图相关JS文件:');
    scripts.forEach(s => console.log('  ' + s));

    // 查看网络请求中的JS文件
    const logs = [];
    await page.on('requestfinished', async (request) => {
      const url = request.url();
      if (url.includes('amap') && url.includes('.js')) {
        console.log('加载JS: ' + url.substring(0, 100));
      }
    });

  } finally {
    await browser.close();
  }
}

main().catch(console.error);
