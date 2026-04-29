import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const BAIDU_FAV_URL = 'https://ditu.baidu.com/?newmap=1&reqflag=pcmap&biz=1&from=webmap&da_par=direct&qt=fav&mode=get&type=favdata';

export default async function getFromBd({ config, browserSessions, outputDir }) {
  let session = config.baidu; // 优先使用 config.js 中的 Cookie
  // 如果 config.js 没有 Cookie，尝试浏览器提取的
  if (!session) {
    session = browserSessions.baidu?.cookieHeader;
  }
  if (!session) {
    throw new Error('没有可用的百度 Cookie。');
  }

  const url = `${BAIDU_FAV_URL}&limit=${encodeURIComponent(String(config.baiduLimit || 400))}&lastver=0`;
  const response = await fetch(url, {
    headers: {
      Cookie: session,
      Referer: 'https://ditu.baidu.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
    },
  });

  const text = await response.text();
  const payload = safeJsonParse(text);
  if (!payload) {
    throw new Error('百度返回了无法解析的内容。');
  }

  await writeFile(path.join(outputDir, 'baidu-favorites.raw.json'), JSON.stringify(payload, null, 2), 'utf8');

  if (payload.result?.error && payload.result.error !== 0) {
    throw new Error(`百度收藏接口返回错误码 ${payload.result.error}，通常表示登录态已失效。`);
  }

  const rawList = payload.sync?.newdata || payload.result?.list || [];
  const items = rawList.map(normalizeFavorite).filter(Boolean);
  await writeFile(path.join(outputDir, 'baidu-favorites.normalized.json'), JSON.stringify(items, null, 2), 'utf8');
  return { items, rawCount: rawList.length };
}

function normalizeFavorite(raw) {
  const detail = raw?.detail?.data || {};
  const ext = detail.extdata || {};
  const source = detail.sourcedata || {};
  const merged = { ...source, ...ext };
  const coords = extractBd09Coords(raw, merged);
  if (!coords) return null;

  // 名称提取：增加对路线收藏的支持（sfavnode/efavnode 中的 name）
  const routeStartName = ext.sfavnode?.name;
  const routeEndName = ext.efavnode?.name;
  const name = firstNonEmpty(merged.name, merged.title, source.name, ext.name, routeStartName, routeEndName);
  if (!name) return null;

  return {
    name,
    address: firstNonEmpty(merged.addr, merged.address, source.addr, ext.address),
    city: firstNonEmpty(merged.city, merged.city_name, findTagName(detail.tags, 2), findTagName(detail.tags, 'city')),
    bd09Lng: coords.lng,
    bd09Lat: coords.lat,
    source,
    ext,
  };
}

function extractBd09Coords(raw, merged) {
  const directPairs = [[merged.lng, merged.lat], [merged.longitude, merged.latitude], [merged.lon, merged.lat], [merged.x, merged.y], [merged.point_x, merged.point_y]];
  for (const [lng, lat] of directPairs) {
    const pair = normalizePair(lng, lat);
    if (pair) return pair;
  }

  // 处理百度 geoptx/geopty 整数坐标（除以 100000 得到经纬度）
  const gx = Number(merged.geoptx);
  const gy = Number(merged.geopty);
  if (Number.isFinite(gx) && Number.isFinite(gy) && gx > 100000 && gy > 100000) {
    const pair = normalizePair(gx / 100000, gy / 100000);
    if (pair) return pair;
  }

  for (const value of [merged.point, merged.location, merged.geo]) {
    const pair = parsePointString(value);
    if (pair) return pair;
  }

  const matches = [];
  walk(raw, (value, pathText) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const pair = normalizePair(value.lng ?? value.longitude ?? value.lon ?? value.x ?? value.point_x, value.lat ?? value.latitude ?? value.y ?? value.point_y);
    if (pair) matches.push({ pair, score: rankPath(pathText) });
    // 也检查 geoptx/geopty
    const gLng = Number(value.geoptx);
    const gLat = Number(value.geopty);
    if (Number.isFinite(gLng) && Number.isFinite(gLat) && gLng > 100000 && gLat > 100000) {
      const gPair = normalizePair(gLng / 100000, gLat / 100000);
      if (gPair) matches.push({ pair: gPair, score: rankPath(pathText) });
    }
    for (const candidate of [value.point, value.location, value.geo]) {
      const stringPair = parsePointString(candidate);
      if (stringPair) matches.push({ pair: stringPair, score: rankPath(pathText) });
    }
  });
  matches.sort((a, b) => a.score - b.score);
  return matches[0]?.pair || null;
}

function walk(value, visit, path = []) {
  visit(value, path.join('.'));
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    walk(child, visit, [...path, key]);
  }
}

function rankPath(pathText) {
  if (pathText.includes('detail.data.sourcedata')) return 0;
  if (pathText.includes('detail.data.extdata')) return 1;
  if (pathText.includes('sourcedata')) return 2;
  if (pathText.includes('extdata')) return 3;
  return 10;
}

function parsePointString(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/(-?\d+(?:\.\d+)?)\s*[,| ]\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  return normalizePair(match[1], match[2]);
}

function normalizePair(lngValue, latValue) {
  const lng = Number(lngValue);
  const lat = Number(latValue);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < 72 || lng > 136 || lat < 3 || lat > 55) return null;
  return { lng: Number(lng.toFixed(6)), lat: Number(lat.toFixed(6)) };
}

function findTagName(tags, type) {
  return tags?.find((tag) => tag?.type === type)?.name || '';
}

function firstNonEmpty(...values) {
  return values.find((value) => typeof value === 'string' && value.trim())?.trim() || '';
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
