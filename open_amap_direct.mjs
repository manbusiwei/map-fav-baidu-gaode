import puppeteer from 'puppeteer';
import config from './config.js';
import { readFileSync } from 'fs';

async function main() {
  console.log('正在启动 Chrome...');

  const browser = await puppeteer.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--window-size=1280,800'
    ],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();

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

    // 先访问一个高德页面让 Cookie 生效
    await page.goto('https://www.amap.com/');
    await page.setCookie(...cookies);
    console.log('Cookie 已注入');

    // 刷新页面
    await page.goto('https://www.amap.com/#center=116.569561,29.359473&zoom=17', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await new Promise(r => setTimeout(r, 5000));

    // 截图
    await page.screenshot({ path: 'amap_feihongjia_final.png', fullPage: false });
    console.log('截图已保存');

    // 获取地图状态
    const result = await page.evaluate(() => {
      const map = window.themap || (window.AMap && Object.values(window.AMap.__instances || {})[0]);
      if (!map) return { error: '未找到地图实例' };

      return {
        center: { lng: map.getCenter().lng, lat: map.getCenter().lat },
        zoom: map.getZoom()
      };
    });

    console.log('地图中心:', result);

    // 检查登录状态
    const bodyText = await page.evaluate(() => document.body?.innerText?.substring(0, 200) || '');
    console.log('页面内容:', bodyText.substring(0, 200));

    console.log('\n✅ Chrome 窗口已打开，请检查飞鸿家位置是否正确');

    // 保持浏览器打开
    await new Promise(r => setTimeout(r, 300000));

  } catch (e) {
    console.error('错误:', e.message);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
