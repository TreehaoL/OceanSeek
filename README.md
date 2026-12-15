# OceanSeek · 寻海

[自由探索](https://treehaol.github.io/OceanSeek/) · [52 秒自动演示](https://treehaol.github.io/OceanSeek/#demo) · [直接查看四份海水样本](https://treehaol.github.io/OceanSeek/#samples)

《海洋与人类可持续发展》课程项目。用两次距离计算，回答两个问题：哪片海离陆地最远？那片海里，有人采到过微塑料吗？

## 游玩

1. 拖动地球，点击一个海上位置落点。离最近陆地越远，得分越高。滚轮或右下角按钮可缩放。
2. 选择“启动全球搜索”。浏览器从覆盖全球的粗网格开始，只细分有机会超过当前最优值的区域。动画回放代表性候选，青色点阵用于展示不同离岸距离下的海域范围。
3. 对照 NOAA 公布的尼莫点，查看三处最近陆地。在“海水样本”中点选橙色标注或 01 至 04，比较四份样本的平均位置、过滤水量和微塑料浓度。

键盘 1、2、3 可直达各章。地球仪获得焦点后，用方向键旋转，按 Enter 在球心落点。右上角自动演示可随时结束，Esc 退出演示。

## 课堂里的问题

海洋把远隔万里的地区连接起来。帆船赛为沿途测量提供了机会，研究人员用固定的采样方法获得可比较的记录。这些记录描述了特定航段的观测值。判断塑料的具体来源和旅程，还需要独立的证据。通过网站右上角的资料入口可继续了解海洋生物误食，以及浙江渔民参与回收、数字平台追溯再生材料的案例。

## 运行与复算

整个网站是静态文件，下载并解压后直接打开 `index.html`。地球纹理、海岸线、观测数据均随站点提供。外部参考链接需要联网。

* 地球影像：[NASA Earth Observatory, Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/)，2004 年 8 月地形和海底地貌版。地球仪使用 WebGL 2，另有 Canvas 2D 后备渲染。
* 数据和方法：[地理计算、观测数据与复现步骤](geo/SOURCES.md)。研究记录来自 [NOAA NCEI 0170967](https://www.ncei.noaa.gov/archive/accession/0170967) 和 [Tanhua 等，2020](https://doi.org/10.1371/journal.pone.0243203)。样本标记采用取样平均位置。坐标与离岸距离为课程探索用途的近似结果。
* 算法测试：在本目录执行 `node geo/build/check.cjs`。
* 站点采用 GitHub Pages，从 main 分支的根目录发布。
