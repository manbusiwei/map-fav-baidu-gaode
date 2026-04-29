import { readFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync('output/baidu-favorites.raw.json', 'utf8'));
const items = raw.sync?.newdata || raw.result?.list || [];

// 找真正普通的点（不含军事关键词）
const normalKeywords = ['餐', '店', '广场', '酒店', '银行'];
for (const item of items) {
  const name = item.detail?.data?.extdata?.name || '';
  if (!name) continue;
  const hasSensitive = /团|营|连|师|军|所|站|部|基地/.test(name);
  const hasNormal = normalKeywords.some(k => name.includes(k));
  if (!hasSensitive && hasNormal) {
    console.log('=== 普通点:', name, '===');
    const ext = item.detail?.data?.extdata || {};
    console.log('geoptx:', ext.geoptx, 'geopty:', ext.geopty);
    console.log('sourcedata:', JSON.stringify(item.detail?.data?.sourcedata || {}).slice(0, 500));
    break;
  }
}
