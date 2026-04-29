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

    const cookies = await page.cookies();
    const csrfCookie = cookies.find(c => c.name === 'x-csrf-token');
    const token = csrfCookie?.value || config.amapToken;

    console.log('🔍 测试 API 分页行为...\n');

    // 测试不同的 offset 值
    for (const offset of [0, 1, 50, 100, 200, 500]) {
      const result = await page.evaluate(async (token, offset) => {
        const res = await fetch(`https://www.amap.com/service/fav/getFav?pgType=favorite&limit=50&offset=${offset}&ver=`, {
          headers: {
            'x-csrf-token': token,
            'Referer': 'https://www.amap.com/wangge/',
            'Origin': 'https://www.amap.com'
          },
          credentials: 'include'
        });

        const text = await res.text();
        let data = {};
        try {
          data = JSON.parse(text);
        } catch (e) {
          // ignore
        }

        const items = data.data?.items || [];
        return {
          status: data.status,
          count: items.length,
          firstItem: items[0]?.data?.name || items[0]?.data?.custom_name || 'none',
          lastItem: items[items.length - 1]?.data?.name || items[items.length - 1]?.data?.custom_name || 'none',
          total: data.data?.total || 0
        };
      }, token, offset);

      console.log(`offset=${offset}:`);
      console.log(`  状态: ${result.status}, 返回: ${result.count} 个, total: ${result.total}`);
      console.log(`  第一条: ${result.firstItem}`);
      console.log(`  最后一条: ${result.lastItem}\n`);
    }

    // 测试不同的 limit 值
    console.log('\n🔍 测试 limit 参数...\n');

    for (const limit of [1, 10, 50, 100, 200, 500, 1000]) {
      const result = await page.evaluate(async (token, limit) => {
        const res = await fetch(`https://www.amap.com/service/fav/getFav?pgType=favorite&limit=${limit}&offset=0&ver=`, {
          headers: {
            'x-csrf-token': token,
            'Referer': 'https://www.amap.com/wangge/',
            'Origin': 'https://www.amap.com'
          },
          credentials: 'include'
        });

        const text = await res.text();
        let data = {};
        try {
          data = JSON.parse(text);
        } catch (e) {
          // ignore
        }

        const items = data.data?.items || [];
        return {
          count: items.length,
          total: data.data?.total || 0
        };
      }, token, limit);

      console.log(`limit=${limit}: 返回 ${result.count} 个, total: ${result.total}`);
    }

  } finally {
    await browser.close();
  }
}

main().catch(console.error);