import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync('output/baidu-favorites.converted.json', 'utf8'));
const target = data.find(item => item.name.includes('炮兵团'));

console.log('找到目标:', target.name);
console.log('百度原始坐标 (BD-09):', target.bd09Lng, target.bd09Lat);
console.log('高德转换坐标 (GCJ-02):', target.gcj02Lng, target.gcj02Lat);
console.log('往返误差:', target.roundTripErrorMeters, '米');
console.log('');
console.log('--- 测试链接 ---');
console.log('');
console.log('1. 高德地图（坐标点标记）:');
console.log('   https://www.amap.com/detail/' + target.gcj02Lng + '_' + target.gcj02Lat);
console.log('');
console.log('2. 高德地图（地图中心+缩放）:');
console.log('   https://www.amap.com/#center=' + target.gcj02Lng + ',' + target.gcj02Lat + '&zoom=16');
console.log('');
console.log('3. 百度地图（原始坐标）:');
console.log('   https://map.baidu.com/?q=map&latlng=' + target.bd09Lat + ',' + target.bd09Lng + '&name=' + encodeURIComponent(target.name) + '&level=16');
