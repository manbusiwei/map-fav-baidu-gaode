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

    // 注入 Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 访问收藏夹页面
    await page.goto('https://www.amap.com/wangge/', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    // 获取所有 Cookies
    const cookies = await page.cookies();
    console.log(`当前 Cookies 数量：${cookies.length}`);
    console.log('Cookie 列表:');
    cookies.forEach(c => {
      console.log(`  ${c.name}=${c.value.substring(0, 20)}... (domain: ${c.domain})`);
    });

    // 查找 CSRF 相关 Cookie
    const csrfCookies = cookies.filter(c =>
      c.name.toLowerCase().includes('csrf') ||
      c.name.toLowerCase().includes('token') ||
      c.name.toLowerCase().includes('session')
    );

    console.log(`\n🔍 找到 ${csrfCookies.length} 个可能相关的 Cookie`);
    csrfCookies.forEach(c => {
      console.log(`  ${c.name}: ${c.value}`);
    });

    // 测试使用 Cookie 中的值作为 Token
    const potentialTokens = csrfCookies.map(c => c.value);
    potentialTokens.push(config.amapToken); // 也测试配置中的 Token

    console.log('\n🧪 测试不同 Token...');

    for (const token of potentialTokens) {
      if (!token) continue;

      // 测试不带 Token
      const resultNoToken = await page.evaluate(async () => {
        try {
          const res = await fetch('https://www.amap.com/service/fav/delFav?id=test&type=101&ver=', {
            method: 'GET',
            credentials: 'include'
          });
          const text = await res.text();
          return { status: res.status, response: text.substring(0, 100) };
        } catch (e) {
          return { error: e.message };
        }
      });

      console.log(`\n不带 Token:`);
      console.log(`  状态: ${resultNoToken.status || resultNoToken.error}`);
      console.log(`  响应: ${resultNoToken.response || resultNoToken.error}`);

      // 测试带 Token
      const resultWithToken = await page.evaluate(async (token) => {
        try {
          const res = await fetch('https://www.amap.com/service/fav/delFav?id=test&type=101&ver=', {
            method: 'GET',
            headers: { 'x-csrf-token': token },
            credentials: 'include'
          });
          const text = await res.text();
          return { status: res.status, response: text.substring(0, 100) };
        } catch (e) {
          return { error: e.message };
        }
      }, token);

      console.log(`使用 Token (${token.substring(0, 8)}...):`);
      console.log(`  状态: ${resultWithToken.status || resultWithToken.error}`);
      console.log(`  响应: ${resultWithToken.response || resultWithToken.error}`);
    }

  } finally {
    await browser.close();
  }
}

main().catch(console.error);