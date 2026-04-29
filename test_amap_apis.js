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
    await page.goto('https://www.amap.com/', { waitUntil: 'networkidle2', timeout: 30000 });

    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    await page.goto('https://www.amap.com/wangge/', { waitUntil: 'networkidle2', timeout: 30000 });
    console.log('✅ 已加载页面');

    // 测试不同的 API 端点和参数组合
    const token = config.amapToken;
    const testCases = [
      {
        name: 'GET www.amap.com',
        url: 'https://www.amap.com/service/fav/delFav?id=test&type=101&ver=',
        method: 'GET',
        headers: { 'x-csrf-token': token }
      },
      {
        name: 'POST www.amap.com',
        url: 'https://www.amap.com/service/fav/delFav',
        method: 'POST',
        headers: { 'x-csrf-token': token, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'id=test&type=101&ver='
      },
      {
        name: 'GET ditu.amap.com',
        url: 'https://ditu.amap.com/service/fav/delFav?id=test&type=101&ver=',
        method: 'GET',
        headers: { 'x-csrf-token': token }
      },
      {
        name: 'POST ditu.amap.com',
        url: 'https://ditu.amap.com/service/fav/delFav',
        method: 'POST',
        headers: { 'x-csrf-token': token, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'id=test&type=101&ver='
      }
    ];

    console.log('\n🔍 测试 API 端点...');

    for (const testCase of testCases) {
      const result = await page.evaluate(async (tc) => {
        try {
          const res = await fetch(tc.url, {
            method: tc.method,
            headers: tc.headers,
            body: tc.body,
            credentials: 'include'
          });

          const text = await res.text();
          return {
            status: res.status,
            response: text.substring(0, 100)
          };
        } catch (e) {
          return { error: e.message };
        }
      }, testCase);

      console.log(`\n${testCase.name}:`);
      console.log(`  状态码: ${result.status || result.error}`);
      console.log(`  响应: ${result.response || result.error}`);
    }

  } finally {
    await browser.close();
  }
}

main().catch(console.error);