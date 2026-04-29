import config from './config.js';

// 测试不同的高德API端点
const endpoints = [
  { name: 'poiInfo旧接口', url: 'https://www.amap.com/service/poiInfo?query_type=TQUERY&keywords=%E6%8B%89%E8%90%A8' },
  { name: '搜索API', url: 'https://restapi.amap.com/v3/place/text?keywords=%E6%8B%89%E8%90%A8&city=%E5%B7%B4%E5%A2%98&output=json&key=demo' },
  { name: '收藏列表', url: 'https://www.amap.com/service/fav/list' },
  { name: '新版搜索', url: 'https://www.amap.com/service/poiSearch?keywords=%E6%8B%8A%E8%90%A8' },
];

for (const ep of endpoints) {
  console.log('\n=== ' + ep.name + ' ===');
  try {
    const res = await fetch(ep.url, {
      headers: {
        Cookie: config.amap,
        Referer: 'https://www.amap.com/',
        'x-csrf-token': config.amapToken,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
      },
    });
    const text = await res.text();
    console.log('状态:', res.status);
    if (text.startsWith('{')) {
      try {
        const j = JSON.parse(text);
        console.log('JSON:', JSON.stringify(j).slice(0, 200));
      } catch {
        console.log('JSON解析失败');
      }
    } else {
      console.log('HTML, 长度:', text.length, '是否反爬:', text.includes('punish') || text.includes('verification'));
    }
  } catch (err) {
    console.log('错误:', err.message);
  }
}

// 测试添加收藏接口
console.log('\n=== 添加收藏 ===');
const form = new URLSearchParams();
const id = Date.now() + Math.floor(Math.random() * 10000);
form.set('data[0][id]', 'test_' + id);
form.set('data[0][type]', '101');
form.set('data[0][data][item_id]', String(id));
form.set('data[0][data][name]', '测试坐标转换');
form.set('data[0][data][address]', '测试地址');
form.set('data[0][data][point_x]', '116.39');
form.set('data[0][data][point_y]', '39.91');

try {
  const res = await fetch('https://www.amap.com/service/fav/addFav?', {
    method: 'POST',
    headers: {
      Cookie: config.amap,
      Referer: 'https://www.amap.com/',
      'x-csrf-token': config.amapToken,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      Accept: 'application/json, text/plain, */*',
    },
    body: form.toString(),
  });
  const text = await res.text();
  console.log('状态:', res.status);
  console.log('响应:', text.slice(0, 300));
} catch (err) {
  console.log('错误:', err.message);
}
