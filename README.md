# baidumap-to-amap

把百度地图收藏点导出为原始坐标，转换成高德使用的 GCJ-02 坐标，再自动导入到高德收藏。

## 当前实现

- 优先使用 config.js 中的百度、高德登录态。
- 如果 config.js 里的登录态失效，程序会尝试从本机 Chrome 默认配置中自动读取当前登录态。
- 百度收藏导出后会把原始结果、标准化结果、转换结果都写到当前项目的 output 目录。
- 坐标转换使用 BD-09 -> GCJ-02 公式，并输出往返误差校验结果。

## 运行

`npm start`

## 输出文件

- output/baidu-favorites.raw.json
- output/baidu-favorites.normalized.json
- output/baidu-favorites.converted.json
- output/baidu-favorites.converted.csv
- output/amap-import.report.json
- output/amap-import.blocked.json

## 精度

项目现在不再通过“地点名称搜索”去猜位置，而是直接使用百度收藏中的原始坐标做转换。
转换后会执行往返误差检查，目标是误差控制在 1 米内。
