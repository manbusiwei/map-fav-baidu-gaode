import puppeteer from 'puppeteer';
import config from './config.js';
import { readFile } from 'node:fs/promises';

const normalize = s => {
  if (!s) return '';
  return String(s)
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}\p{Z}]/gu, ''); // 移除标点、符号、空白
};

async function main() {
  const reportData = await readFile('./output/amap-import.report.json', 'utf8');
  const report = JSON.parse(reportData);
  const targets = report.success.map(item => ({
    name: normalize(item.name),
    addr: normalize(item.address).substring(0, 10)
  }));

  console.log(`🎯 目标：删除 ${targets.length} 个错误点`);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox'],
    timeout: 180000
  });

  try {
    const page = await browser.newPage();
    await page.goto('https://www.amap.com/', { waitUntil: 'networkidle2', timeout: 30000 });

    // 注入 Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 访问收藏夹页面（建立真实浏览器会话）
    await page.goto('https://www.amap.com/wangge/', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));
    console.log('✅ 已加载收藏夹页面');

    // 从 Cookie 中获取有效的 CSRF Token
    const cookies = await page.cookies();
    const csrfCookie = cookies.find(c => c.name === 'x-csrf-token');
    const effectiveToken = csrfCookie?.value || config.amapToken;

    console.log(`使用 Token: ${effectiveToken?.substring(0, 8) || '无'}...`);

    // 获取收藏列表
    const result = await page.evaluate(async (token) => {
      const res = await fetch('https://www.amap.com/service/fav/getFav?pgType=favorite&limit=500&offset=0&ver=', {
        headers: {
          'x-csrf-token': token,
          'Referer': 'https://www.amap.com/wangge/',
          'Origin': 'https://www.amap.com'
        },
        credentials: 'include'
      });

      const text = await res.text();
      let items = [];

      try {
        const data = JSON.parse(text);
        if (data.status === 1) {
          items = data.data?.items || [];
        }
      } catch (e) {
        console.error('JSON 解析失败:', e);
      }

      return items;
    }, effectiveToken);

    console.log(`📦 获取到 ${result.length} 个收藏项`);

    // 调试：检查是否有目标关键词
    const unmatchedTargets = targets.filter(t => {
      return !result.some(item => {
        const name = normalize(item.data?.name || item.data?.custom_name);
        return name.includes(t.name) || t.name.includes(name);
      });
    });
    console.log(`\n🔍 未匹配的目标数量: ${unmatchedTargets.length}`);
    if (unmatchedTargets.length > 0 && unmatchedTargets.length <= 10) {
      unmatchedTargets.forEach(t => {
        console.log(`  未匹配: '${t.name}'`);
        // 检查是否有类似名称
        const similar = result.filter(item => {
          const name = normalize(item.data?.name || item.data?.custom_name);
          return name.includes(t.name.substring(0, 3));
        });
        if (similar.length > 0) {
          similar.slice(0, 3).forEach(item => {
            const name = item.data?.name || item.data?.custom_name;
            console.log(`    类似: '${name}' (normalized: '${normalize(name)}')`);
          });
        }
      });
    }

    // 查找匹配项
    const matches = [];
    for (const item of result) {
      const name = normalize(item.data?.name || item.data?.custom_name);
      const addr = normalize(item.data?.address || item.data?.custom_address).substring(0, 10);
      const id = item.id || item.data?.item_id;

      if (!id) continue;

      const match = targets.some(t =>
        name && t.name && (
          name.includes(t.name) ||
          t.name.includes(name)
        )
      );

      if (match) {
        matches.push({ id, name: item.data?.name || item.data?.custom_name });
      }
    }

    console.log(`\n🔍 找到 ${matches.length} 个匹配项`);
    console.log('匹配项详情:');
    matches.forEach(m => console.log(`  - ${m.name}`));

    if (matches.length === 0) {
      console.log('✅ 没有找到匹配项，可能已清理完毕');
      return;
    }

    console.log('示例:', matches.slice(0, 3).map(m => m.name).join(', '));

    // 使用 GET 请求和有效的 Token 删除
    let successCount = 0;

    for (const match of matches) {
      console.log(`→ 删除：${match.name}`);

      const delResult = await page.evaluate(async (id, token) => {
        try {
          const res = await fetch(`https://www.amap.com/service/fav/delFav?id=${id}&type=101&ver=`, {
            method: 'GET',
            headers: {
              'x-csrf-token': token,
              'Referer': 'https://www.amap.com/wangge/',
              'Origin': 'https://www.amap.com'
            },
            credentials: 'include'
          });

          const text = await res.text();
          return {
            status: res.status,
            response: text.substring(0, 200)
          };
        } catch (e) {
          return { error: e.message };
        }
      }, match.id, effectiveToken);

      if (delResult.error) {
        console.log(`  ✗ 错误：${delResult.error}`);
      } else if (delResult.status >= 200 && delResult.status < 400 && !delResult.response?.includes('非法')) {
        console.log(`  ✓ 成功`);
        successCount++;
      } else {
        console.log(`  ✗ 失败 (${delResult.status})`);
        console.log(`  响应：${delResult.response}`);
      }

      await new Promise(r => setTimeout(r, 1000));
    }

    console.log(`\n📊 最终结果：成功 ${successCount}/${matches.length}`);

    // 重新验证
    console.log('\n🔍 重新验证...');
    const verifyResult = await page.evaluate(async (token) => {
      const res = await fetch('https://www.amap.com/service/fav/getFav?pgType=favorite&limit=500&offset=0&ver=', {
        headers: {
          'x-csrf-token': token,
          'Referer': 'https://www.amap.com/wangge/',
          'Origin': 'https://www.amap.com'
        },
        credentials: 'include'
      });

      const text = await res.text();
      try {
        const data = JSON.parse(text);
        return {
          count: (data.data?.items || []).length,
          status: data.status
        };
      } catch {
        return { count: 0, status: 0 };
      }
    }, effectiveToken);

    console.log(`验证结果：剩余 ${verifyResult.count} 个收藏项（状态：${verifyResult.status}）`);

  } finally {
    await browser.close();
  }
}

main().catch(console.error);