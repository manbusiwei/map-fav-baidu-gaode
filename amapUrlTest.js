// 尝试不同的URL格式来测试精度
import config from './config.js';

// 用坐标直接搜索高德
const url = `https://uri.amap.com/search?keyword=%E7%82%AE%E5%85%B5%E5%9B%A2&center=126.994567,26.465582&src=myapp&radius=50`;
console.log('高德URI API 搜索:');
console.log(url);
console.log('');

// 简单地图链接（center + zoom）
console.log('高德地图 center 链接:');
console.log('https://www.amap.com/#center=126.994567,26.465582&zoom=16');
console.log('');

// 试试不用 hash，直接用坐标路径
console.log('高德地图 place 链接（尝试）:');
console.log('https://www.amap.com/place/126.994567,26.465582');
console.log('');

// 用搜索方式
console.log('高德地图 搜索坐标链接:');
console.log('https://www.amap.com/search?query=126.994567,26.465582');
console.log('');

// 测试：先通过高德 API 搜索坐标附近POI，获取真实的 place ID
console.log('=== 通过高德API搜索附近的POI ===');
const searchUrl = `https://www.amap.com/service/poiInfo?query_type=TQUERY&keywords=${encodeURIComponent('炮兵团')}&center=126.994567,26.465582&region=g320400`;

try {
  const res = await fetch(searchUrl, {
    headers: {
      Cookie: config.amap,
      Referer: 'https://www.amap.com/',
      'x-csrf-token': config.amapToken,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
    },
  });
  const text = await res.text();
  if (text.startsWith('{')) {
    const j = JSON.parse(text);
    if (j?.data?.poi_list?.length) {
      console.log('找到POI:');
      for (const poi of j.data.poi_list.slice(0, 5)) {
        console.log('  ID:', poi.id || poi.poiid);
        console.log('  名称:', poi.name);
        console.log('  坐标:', poi.location?.lng || poi.x, poi.location?.lat || poi.y);
        console.log('');
      }
    } else {
      console.log('未找到POI:', JSON.stringify(j).slice(0, 200));
    }
  } else {
    console.log('反爬HTML，长度:', text.length);
  }
} catch (e) {
  console.log('搜索失败:', e.message);
}

// 最后，尝试用高德搜索API（非收藏接口）
console.log('=== 备用方案 ===');
console.log('你可以手动在高德地图上搜索坐标:');
console.log('经度: 126.994567');
console.log('纬度: 26.465582');
