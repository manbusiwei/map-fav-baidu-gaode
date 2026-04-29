import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync('output/baidu-favorites.converted.json', 'utf8'));
const target = data.find(item => item.name.includes('炮兵团'));

console.log('找到目标:', target.name);
console.log('高德坐标:', target.gcj02Lng, target.gcj02Lat);
console.log('');

// 尝试用坐标生成 hash
const hash1 = createHash('md5').update(String(target.gcj02Lng) + '_' + String(target.gcj02Lat)).digest('hex');
console.log('链接1 (坐标hash):');
console.log(`https://www.amap.com/ssr/place/${hash1}?id=${hash1}&lon=${target.gcj02Lng}&lat=${target.gcj02Lat}&name=${encodeURIComponent(target.name)}&address=${encodeURIComponent(target.address || '')}&source=contextMenu`);
console.log('');

// 用坐标+名称
const hash2 = createHash('md5').update(target.gcj02Lng + '_' + target.gcj02Lat + '_' + target.name).digest('hex');
console.log('链接2 (坐标+名称hash):');
console.log(`https://www.amap.com/ssr/place/${hash2}?id=${hash2}&lon=${target.gcj02Lng}&lat=${target.gcj02Lat}&name=${encodeURIComponent(target.name)}&address=${encodeURIComponent(target.address || '')}&source=contextMenu`);
