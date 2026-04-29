import config from './config.js';

// 先测试 Cookie 是否还有效
console.log('=== 测试高德 Cookie ===');
const res = await fetch('https://www.amap.com/', {
  headers: {
    Cookie: config.amap,
    Referer: 'https://www.amap.com/',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  },
});
console.log('状态:', res.status);
const html = await res.text();
console.log('HTML前200:', html.slice(0, 200));
console.log('Cookie长度:', config.amap.length);
