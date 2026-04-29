import puppeteer from 'puppeteer';
import config from './config.js';

const normalize = s => {
  if (!s) return '';
  return String(s)
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}\p{Z}]/gu, '');
};

async function verifyFavStatus() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();

    // 设置Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return {
        name,
        value,
        domain: '.amap.com',
        path: '/',
        secure: true
      };
    }));

    // 访问收藏页面
    await page.goto('https://www.amap.com/wangge/', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // 从 Cookie 获取有效 Token
    const cookies = await page.cookies();
    const csrfCookie = cookies.find(c => c.name === 'x-csrf-token');
    const effectiveToken = csrfCookie?.value || config.amapToken;

    console.log(`使用 Token: ${effectiveToken?.substring(0, 8) || '无'}...`);

    // 获取完整收藏列表
    console.log('\n🔍 正在验证收藏夹状态...');
    let allItems = [];
    const seenIds = new Set();
    let offset = 0;

    while (offset < 1000) {
      const { status, text } = await page.evaluate(async (token, offset) => {
        const res = await fetch(`https://www.amap.com/service/fav/getFav?pgType=favorite&limit=500&offset=${offset}&ver=`, {
          headers: {
            'x-requested-with': 'XMLHttpRequest',
            'x-csrf-token': token,
            'Referer': 'https://www.amap.com/wangge/',
            'Origin': 'https://www.amap.com'
          },
          credentials: 'include'
        });
        return {
          status: res.status,
          text: await res.text()
        };
      }, effectiveToken, offset);

      if (status !== 200) break;

      const data = JSON.parse(text);
      if (data.status !== 1) break;

      const items = data.data?.items || [];

      // 去重：使用 id 作为唯一标识
      const newItems = items.filter(item => !seenIds.has(item.id || item.data?.item_id));
      newItems.forEach(item => seenIds.add(item.id || item.data?.item_id));

      allItems = allItems.concat(newItems);
      if (items.length === 0) break;
      offset += 1; // 避免无限循环
    }

    console.log(`\n📦 当前收藏总数: ${allItems.length} 个`);

    // 分析收藏项
    const militaryKeywords = ['炮', '团', '营', '连', '师', '军', '基地', '队', '部'];
    const militaryItems = allItems.filter(item => {
      const name = item.data?.name || item.data?.custom_name || '';
      return militaryKeywords.some(kw => name.includes(kw));
    });

    console.log(`\n⚠️ 含军事关键词的收藏: ${militaryItems.length} 个`);
    if (militaryItems.length > 0) {
      console.log('\n示例军事相关收藏:');
      militaryItems.slice(0, 5).forEach(item => {
        const name = item.data?.name || item.data?.custom_name || '无名称';
        const address = item.data?.address || item.data?.custom_address || '无地址';
        console.log(`- ${name} | ${address}`);
      });
    }

    // 检查特定错误点是否残留
    const checkNames = ['炮兵团', '罗浮山124师师部', '教导队'];
    console.log('\n🔍 检查特定错误点是否残留:');
    const found = [];

    checkNames.forEach(name => {
      const matches = allItems.filter(item => {
        const itemName = item.data?.name || item.data?.custom_name || '';
        return itemName.includes(name);
      });

      if (matches.length > 0) {
        found.push(name);
        console.log(`✗ 残留检测: '${name}' (${matches.length}个)`);
      } else {
        console.log(`✓ 已清理: '${name}'`);
      }
    });

    if (found.length === 0) {
      console.log('\n✅ 所有已知错误点已清理完毕');
    } else {
      console.log(`\n❗ 发现 ${found.length} 个遗留错误点，建议重新执行清理`);
    }

  } finally {
    await browser.close();
  }
}

verifyFavStatus().catch(console.error);