import puppeteer from 'puppeteer';
import config from './config.js';
import { readFile } from 'node:fs/promises';

// 安全归一化函数
function normalize(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .replace(/[^\w一-龥]/g, '')
    .replace(/\s+/g, '');
}

async function main() {
  // 1. 加载导入报告并提取关键信息
  const reportData = await readFile('./output/amap-import.report.json', 'utf8');
  const report = JSON.parse(reportData);
  const itemsToDelete = report.success.map(item => ({
    name: item.name,
    address: item.address,
    normalized: {
      name: normalize(item.name),
      address: normalize(item.address)
    }
  }));

  console.log(`需要删除 ${itemsToDelete.length} 个错误导入点`);
  console.log('\n🔍 导入报告示例:');
  itemsToDelete.slice(0, 2).forEach(item => {
    console.log(`- 名称: '${item.name}' | 地址: '${item.address}'`);
    console.log(`  归一化: '${item.normalized.name}' | '${item.normalized.address}'`);
  });

  // 2. 启动浏览器
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    timeout: 60000
  });

  try {
    const page = await browser.newPage();

    // 3. 设置Cookie
    console.log('\n🍪 正在设置Cookie...');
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

    // 4. 访问收藏页面
    console.log('\n🌐 访问高德地图收藏夹...');
    await page.goto('https://www.amap.com/wangge/', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // 5. 验证登录状态
    const isLoggedIn = await page.waitForFunction(() =>
      !!document.querySelector('.user-name, .user-avatar'),
      { timeout: 10000 }
    ).catch(() => false);

    if (!isLoggedIn) {
      await page.screenshot({ path: 'login_failed.png' });
      throw new Error('⚠️ 检测到未登录 - 请检查config.amap是否有效');
    }
    console.log('✅ 已确认登录状态');

    // 6. 获取完整收藏列表（处理分页）
    console.log('\n📥 正在获取完整收藏列表...');
    let allItems = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore && offset < 1000) {
      console.log(`  获取第 ${offset + 1} 页...`);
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
      }, config.amapToken, offset);

      if (status !== 200) {
        throw new Error(`API请求失败 (${offset}页): ${status} ${text.substring(0, 200)}`);
      }

      const data = JSON.parse(text);
      if (data.status !== 1) {
        throw new Error(`API业务错误 (${offset}页): ${JSON.stringify(data)}`);
      }

      const items = data.data?.items || [];
      console.log(`  获取到 ${items.length} 条记录`);
      allItems = allItems.concat(items);
      hasMore = items.length > 0;
      offset += 500;
    }

    console.log(`\n📦 共获取到 ${allItems.length} 个收藏项`);

    // 7. 调试输出：查看第一个item的结构
    if (allItems.length > 0) {
      const sample = allItems[0];
      console.log('\n🔍 收藏项数据结构示例:');
      console.log('完整数据:', JSON.stringify({
        id: sample.id,
        data: sample.data,
        name: sample.name,
        address: sample.address
      }, null, 2));
      console.log('extdata结构:', JSON.stringify(sample.data?.extdata, null, 2));
    }

    // 7. 归一化收藏项（修正数据结构）
    const normalizedItems = allItems.map(item => ({
      id: item.id || item.data?.item_id,
      name: item.data?.name || item.data?.custom_name || '无名称',
      address: item.data?.address || item.data?.custom_address || '无地址',
      normalized: {
        name: normalize(item.data?.name || item.data?.custom_name),
        address: normalize(item.data?.address || item.data?.custom_address)
      }
    }));

    // 8. 调试输出
    console.log('\n📋 收藏列表示例:');
    normalizedItems.slice(0, 3).forEach(item => {
      console.log(`- ID: ${item.id.substring(0, 8)}...`);
      console.log(`  原始: '${item.name}' | '${item.address}'`);
      console.log(`  归一化: '${item.normalized.name}' | '${item.normalized.address}'`);
    });

    // 9. 关键匹配逻辑（名称+地址双重验证）
    console.log('\n🔍 开始匹配错误收藏点...');
    const matches = [];

    for (const target of itemsToDelete) {
      const match = normalizedItems.find(item => {
        // 匹配条件1：名称高度相似
        const nameMatch = item.normalized.name && (
          item.normalized.name.includes(target.normalized.name) ||
          target.normalized.name.includes(item.normalized.name)
        );

        // 匹配条件2：地址高度相似（更可靠的匹配依据）
        const addressMatch = item.normalized.address && target.normalized.address && (
          item.normalized.address.includes(target.normalized.address.substring(0, 8)) ||
          target.normalized.address.includes(item.normalized.address.substring(0, 8))
        );

        return nameMatch && addressMatch;
      });

      if (match) {
        matches.push({
          ...target,
          matchId: match.id,
          matchName: match.name,
          matchAddress: match.address
        });
        console.log(`✓ 匹配成功: '${target.name}' → 收藏ID: ${match.id.substring(0,8)}...`);
      }
    }

    console.log(`\n✅ 共找到 ${matches.length} 个匹配项`);

    // 10. 执行删除
    if (matches.length > 0) {
      console.log('\n🧹 正在删除匹配项...');
      for (const match of matches) {
        console.log(`→ 删除: ${match.name} (ID: ${match.matchId.substring(0,8)}...)`);

        await page.evaluate(async (id, token) => {
          await fetch('https://www.amap.com/service/fav/delFav', {
            method: 'POST',
            headers: {
              'x-csrf-token': token,
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: `id=${id}&type=101&ver=`,
            credentials: 'include'
          });
        }, match.matchId, config.amapToken);

        await new Promise(r => setTimeout(r, 1500));
      }
      console.log(`\n🎉 成功删除 ${matches.length} 个错误点！`);
    } else {
      console.log('\n⚠️ 未找到匹配项，请检查数据是否已手动清理');
    }

  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error('\n❌ 执行失败:', error.message);
  process.exit(1);
});