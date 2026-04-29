import puppeteer from 'puppeteer';
import { mkdir, rm, copyFile } from 'node:fs/promises';
import path from 'path';

const CHROME_EXE = 'C:/Users/Administrator/AppData/Local/Google/Chrome/Application/chrome.exe';
const USER_DATA_DIR = 'C:/Users/Administrator/AppData/Local/Google/Chrome/User Data';
const TEMP_PROFILE = path.join(process.cwd(), '.runtime', 'chrome-copy-profile');

// 清理旧目录
await rm(TEMP_PROFILE, { recursive: true, force: true });
await mkdir(TEMP_PROFILE, { recursive: true });

// 复制必要的文件（排除 LOCK 文件）
console.log('复制 Chrome 数据文件...');
const filesToCopy = [
  'Local State',
  'Default/Cookies',
  'Default/Cookies-journal',
  'Default/Network/Cookies',
  'Default/Network/Cookies-journal',
];

for (const rel of filesToCopy) {
  const src = path.join(USER_DATA_DIR, rel);
  const dest = path.join(TEMP_PROFILE, rel);
  try {
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(src, dest);
    console.log(`  已复制: ${rel}`);
  } catch (err) {
    console.log(`  跳过: ${rel} (${err.message})`);
  }
}

console.log('\n启动 Puppeteer 读取 Cookie...');
const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: CHROME_EXE,
  userDataDir: TEMP_PROFILE,
  args: [
    '--profile-directory=Default',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-gpu',
  ],
});

// 访问百度和高德
for (const [name, url] of Object.entries({
  baidu: 'https://ditu.baidu.com/',
  amap: 'https://www.amap.com/',
})) {
  console.log(`\n访问 ${name}...`);
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  const cookies = await page.cookies();
  console.log(`${name} Cookie 数量: ${cookies.length}`);

  if (cookies.length > 0) {
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const csrfCookie = cookies.find(c => c.name === 'x-csrf-token');

    console.log(`${name} Cookie 长度: ${cookieHeader.length}`);
    console.log(`${name} CSRF Token: ${csrfCookie?.value || '(空)'}`);
    console.log(`${name} Cookie 前100字符: ${cookieHeader.slice(0, 100)}`);

    // 测试 API
    if (name === 'baidu') {
      const testUrl = 'https://ditu.baidu.com/?newmap=1&reqflag=pcmap&biz=1&from=webmap&da_par=direct&qt=fav&mode=get&type=favdata&limit=1&lastver=0';
      const res = await fetch(testUrl, {
        headers: { Cookie: cookieHeader, Referer: 'https://ditu.baidu.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        console.log(`百度测试: error=${json.result?.error}, 收藏数=${(json.sync?.newdata || json.result?.list || []).length}`);
      } catch {
        console.log('百度测试: 非JSON响应');
      }
    } else if (name === 'amap') {
      const testUrl = `https://www.amap.com/service/poiInfo?query_type=TQUERY&keywords=${encodeURIComponent('天安门')}`;
      const res = await fetch(testUrl, {
        headers: {
          Cookie: cookieHeader,
          Referer: 'https://www.amap.com/',
          'x-csrf-token': csrfCookie?.value || '',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      const text = await res.text();
      if (text.startsWith('{')) {
        try {
          const j = JSON.parse(text);
          console.log(`高德测试: 结果数=${j?.data?.poi_list?.length || 0}`);
        } catch {
          console.log('高德测试: JSON解析失败');
        }
      } else {
        console.log('高德测试: HTML响应(可能被反爬), 长度=' + text.length);
      }
    }
  } else {
    console.log(`${name}: 没有获取到任何Cookie`);
  }

  await page.close();
}

await browser.close();
console.log('\nChrome 已关闭');

// 清理临时文件
await rm(TEMP_PROFILE, { recursive: true, force: true });
