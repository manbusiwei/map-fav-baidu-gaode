import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

const lng = '116.569561';
const lat = '29.359473';

const urls = [
  `https://www.amap.com/#center=${lng},${lat}&zoom=16`,
  `https://uri.amap.com/marker?position=${lng},${lat}&coordinate=gcj02`,
  `https://ditu.amap.com/search?query=${lng},${lat}`,
];

async function main() {
  console.log('正在打开标签页...\n');

  for (const url of urls) {
    // 在新标签页中打开（使用已登录的 Chrome）
    await execAsync(`start "" "${url}"`);
    console.log(`已打开: ${url}`);
    await new Promise(r => setTimeout(r, 1500));
  }

  console.log('\n✅ 所有URL已在新标签页打开');
}

main().catch(e => {
  console.error(e.message);
  process.exit(1);
});