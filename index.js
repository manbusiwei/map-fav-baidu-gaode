import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import addDataToAmap from './addDataToAmap.js';
import config from './config.js';
import getFromBd from './getFromBd.js';
import { getBrowserSessions } from './session.js';
import transformData, { maxRoundTripErrorMeters } from './transformData.js';

async function main() {
  const runtimeDir = path.join(process.cwd(), '.runtime');
  const outputDir = path.join(process.cwd(), 'output');
  await mkdir(runtimeDir, { recursive: true });
  await mkdir(outputDir, { recursive: true });

  console.log('开始检查浏览器登录态...');
  const browserSessions = await getBrowserSessions({ runtimeDir });

  console.log('开始导出百度地图收藏...');
  const exportResult = await getFromBd({ config, browserSessions, outputDir });
  if (!exportResult.items.length) {
    throw new Error('没有导出到任何百度收藏点。请先确认这台机器上的百度地图已登录，或在 config.js 中提供有效的百度 Cookie。');
  }

  console.log(`已导出 ${exportResult.items.length} 个百度收藏点，开始坐标转换...`);
  const converted = transformData(exportResult.items);
  const roundTripError = maxRoundTripErrorMeters(converted);
  await writeFile(path.join(outputDir, 'baidu-favorites.converted.json'), JSON.stringify(converted, null, 2), 'utf8');
  await writeFile(path.join(outputDir, 'baidu-favorites.converted.csv'), toCsv(converted), 'utf8');
  console.log(`坐标转换完成，理论往返误差最大 ${roundTripError.toFixed(4)} 米。`);

  // 验证高德登录态 - 直接检查是否有Cookie和Token，不再使用容易被反爬的API验证
  const amapSession = resolveAmapSession(config, browserSessions);
  const amapReady = amapSession.cookieHeader && amapSession.token;
  if (!amapReady) {
    await writeFile(path.join(outputDir, 'amap-import.blocked.json'), JSON.stringify({ ok: false, reason: 'missing_cookie_or_token' }, null, 2), 'utf8');
    throw new Error('高德地图当前没有可用登录态，无法自动导入。转换结果已写入 output 目录，程序也已记录阻塞原因。');
  }

  console.log('高德登录态可用，开始导入高德收藏...');
  const importResult = await addDataToAmap(converted, { config, browserSessions, outputDir });
  await writeFile(path.join(outputDir, 'amap-import.report.json'), JSON.stringify(importResult, null, 2), 'utf8');
  if (importResult.failed.length) {
    throw new Error(`高德导入未完全成功：成功 ${importResult.success.length}，失败 ${importResult.failed.length}。详见 output/amap-import.report.json。`);
  }

  console.log(`全部完成：成功导入 ${importResult.success.length} 个地点到高德地图。`);
}

function toCsv(items) {
  const headers = ['name', 'address', 'city', 'bd09Lng', 'bd09Lat', 'gcj02Lng', 'gcj02Lat', 'roundTripErrorMeters'];
  const rows = items.map((item) => headers.map((header) => escapeCsv(item[header])).join(','));
  return [headers.join(','), ...rows].join('\n');
}

function escapeCsv(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function resolveAmapSession(config, browserSessions) {
  const configCookie = config.amap || '';
  const configToken = config.amapToken || '';
  const browserCookie = browserSessions.amap?.cookieHeader || '';
  const browserToken = browserSessions.amap?.csrfToken || '';
  return {
    cookieHeader: configCookie || browserCookie,
    token: configToken || browserToken,
  };
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
