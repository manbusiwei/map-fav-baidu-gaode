import puppeteer from 'puppeteer';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'path';

const CHROME_USER_DATA = 'C:/Users/Administrator/AppData/Local/Google/Chrome/User Data';
const CHROME_EXE = 'C:/Users/Administrator/AppData/Local/Google/Chrome/Application/chrome.exe';

export async function getBrowserSessions({ runtimeDir }) {
  const output = { baidu: null, amap: null };

  try {
    const profileDir = path.join(runtimeDir, 'chrome-session');
    await rm(profileDir, { recursive: true, force: true });
    await mkdir(path.join(profileDir, 'Default', 'Network'), { recursive: true });

    // 复制 Chrome 数据文件（如果 Chrome 正在运行，Cookie 文件会被锁定）
    let cookieFileCopied = false;
    for (const rel of ['Local State', 'Default/Network/Cookies', 'Default/Network/Cookies-journal']) {
      try {
        await copyFile(path.join(CHROME_USER_DATA, rel), path.join(profileDir, rel));
        if (rel.includes('Cookies')) cookieFileCopied = true;
      } catch {
        // Cookie 文件被锁定，跳过
      }
    }

    // 如果 Cookie 文件没有被成功复制，说明 Chrome 正在运行且锁定了文件
    // 此时启动的 Chrome 不会有有效的登录态，直接返回 null
    if (!cookieFileCopied) {
      console.log('Chrome Cookie 文件被锁定，跳过浏览器登录态提取（将使用 config.js 中的 Cookie）');
      return output;
    }

    const scriptPath = path.join(runtimeDir, 'read-browser-session.mjs');
    const script = [
      "import puppeteer from 'puppeteer';",
      'const browser = await puppeteer.launch({',
      "  headless: 'new',",
      `  executablePath: '${CHROME_EXE}',`,
      `  userDataDir: '${profileDir.replaceAll('\\', '/')}',`,
      "  args: ['--profile-directory=Default', '--no-first-run', '--no-default-browser-check']",
      '});',
      'const pages = { baidu: "https://ditu.baidu.com/", amap: "https://www.amap.com/" };',
      'const out = {};',
      'for (const [name, url] of Object.entries(pages)) {',
      '  const page = await browser.newPage();',
      "  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });",
      '  const cookies = await page.cookies();',
      "  const cookieHeader = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; ');",
      "  const csrfCookie = cookies.find((cookie) => cookie.name === 'x-csrf-token');",
      '  out[name] = { cookieHeader, csrfToken: csrfCookie?.value || "" };',
      '  await page.close();',
      '}',
      'console.log(JSON.stringify(out));',
      'await browser.close();',
    ].join('\n');

    await writeFile(scriptPath, script, 'utf8');
    const result = await execFileText('node', [scriptPath], { cwd: process.cwd(), timeout: 120000 });
    const parsed = JSON.parse(result.stdout.trim() || '{}');
    output.baidu = parsed.baidu || null;
    output.amap = parsed.amap || null;
  } catch {
    // 提取失败，静默返回 null，由 config.js 兜底
  }

  return output;
}

function execFileText(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, ...options }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || error.message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}
