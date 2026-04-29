import puppeteer from 'puppeteer';
import config from './config.js';
import path from 'path';
import { rm, copyFile, mkdir } from 'node:fs/promises';

const CHROME_USER_DATA = 'C:/Users/Administrator/AppData/Local/Google/Chrome/User Data';
const TEMP_PROFILE = path.join(process.cwd(), '.runtime', 'amap-del-probe');

await rm(TEMP_PROFILE, { recursive: true, force: true });
await mkdir(path.join(TEMP_PROFILE, 'Default', 'Network'), { recursive: true });

let cookieCopied = false;
for (const rel of ['Local State', 'Default/Network/Cookies', 'Default/Network/Cookies-journal']) {
  try {
    await copyFile(path.join(CHROME_USER_DATA, rel), path.join(TEMP_PROFILE, rel));
    if (rel.includes('Cookies')) cookieCopied = true;
  } catch {}
}

if (!cookieCopied) console.log('Cookie被锁定，将用config注入');

console.log('启动临时浏览器...');
const browser = await puppeteer.launch({
  headless: false,
  executablePath: 'C:/Users/Administrator/AppData/Local/Google/Chrome/Application/chrome.exe',
  userDataDir: TEMP_PROFILE,
  args: ['--profile-directory=Default', '--no-first-run', '--no-default-browser-check'],
});

try {
  const page = await browser.newPage();

  // 拦截请求
  const captured = [];
  page.on('request', req => {
    if (req.url().includes('/service/fav/')) {
      captured.push({ method: req.method(), url: req.url() });
    }
  });
  page.on('response', async resp => {
    const url = resp.url();
    if (url.includes('/service/fav/')) {
      try {
        const body = await resp.text();
        console.log(`\n[RESPONSE] ${resp.status()} ${url}`);
        console.log(body.slice(0, 500));
      } catch {}
    }
  });

  // 1. 直接调API拿收藏列表
  console.log('\n=== 调用收藏列表API ===');
  const listUrl = 'https://www.amap.com/service/fav/list?pgType=favorite&limit=10&offset=1';
  const res = await fetch(listUrl, {
    headers: {
      Cookie: config.amap,
      Referer: 'https://www.amap.com/wangge/',
      Origin: 'https://www.amap.com',
      'x-csrf-token': config.amapToken,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });
  console.log('状态:', res.status, '长度:', (await res.clone()).text());
  // res已读，重新fetch
  const r2 = await fetch(listUrl, {
    headers: {
      Cookie: config.amap,
      Referer: 'https://www.amap.com/wangge/',
      Origin: 'https://www.amap.com',
      'x-csrf-token': config.amapToken,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });
  console.log('状态:', r2.status);
  const text = await r2.text();
  console.log(text.slice(0, 500));

  // 2. 访问收藏夹页面看DOM
  console.log('\n=== 访问收藏夹页面 ===');
  await page.goto('https://www.amap.com/wangge/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(r => setTimeout(r, 3000));

  // 找删除按钮
  const deleteBtns = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('*')).filter(el => {
      const text = el.textContent?.trim();
      return text === '删除' && el.offsetParent !== null;
    }).map(el => ({
      tag: el.tagName,
      class: el.className?.toString()?.slice(0, 60),
    }));
  });
  console.log('删除按钮:', JSON.stringify(deleteBtns, null, 2));

  // 尝试在页面上点击第一个item，触发详情面板，然后点删除
  // 先看看有哪些可交互的元素
  const elements = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[class*="item"], [class*="card"]'))
      .filter(el => el.textContent?.trim().length > 0)
      .slice(0, 5)
      .map(el => ({
        text: el.textContent?.trim()?.slice(0, 50),
        class: el.className?.toString()?.slice(0, 60),
      }));
  });
  console.log('收藏项:', JSON.stringify(elements, null, 2));

  // 等待用户观察
  console.log('\n请你在页面上手动操作：');
  console.log('1. 点击一个你确认是我们刚导入的错误收藏点');
  console.log('2. 找到并点击"删除"');
  console.log('我会记录整个过程的网络请求。\n');
  await new Promise(r => setTimeout(r, 15000)); // 给15秒时间

} finally {
  await browser.close();
  await rm(TEMP_PROFILE, { recursive: true, force: true });
  console.log('浏览器已关闭');
}
