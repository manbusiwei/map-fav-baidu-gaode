import config from './config.js';

// 测试不同的Amap搜索端点
const urls = [
  {
    name: 'poiInfo',
    url: 'https://www.amap.com/service/poiInfo?query_type=TQUERY&keywords=罗浮山&city=441300',
  },
  {
    name: 'suggestV2',
    url: 'https://www.amap.com/service/suggest/v2?input=罗浮山&datatype=all&output=json',
  },
  {
    name: 'poiSearch',
    url: 'https://www.amap.com/service/poiSearch?keywords=罗浮山&city=441300',
  },
  {
    name: 'suggest',
    url: 'https://www.amap.com/service/suggest?keyword=罗浮山&city=441300&max=5',
  },
];

for (const { name, url } of urls) {
  console.log(`\n=== ${name} ===`);
  try {
    const res = await fetch(url, {
      headers: {
        Cookie: config.amap,
        Referer: 'https://www.amap.com/',
        'x-csrf-token': config.amapToken,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json, text/plain, */*',
      },
    });
    const text = await res.text();
    console.log('Status:', res.status, 'Len:', text.length);
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const j = JSON.parse(text);
        if (j?.data?.poi_list?.length) {
          const p = j.data.poi_list[0];
          console.log('✅ 找到:', p.name, '| 坐标:', p.longitude || p.location?.lng, p.latitude || p.location?.lat, '| 地址:', p.address);
        } else {
          console.log('JSON:', JSON.stringify(j).slice(0, 300));
        }
      } catch {
        console.log('JSON parse failed');
      }
    } else if (text.includes('punish') || text.includes('验证') || text.includes('captcha')) {
      console.log('被反爬');
    } else {
      console.log('HTML前300:', text.slice(0, 300));
    }
  } catch(e) {
    console.log('错误:', e.message);
  }
}
