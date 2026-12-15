# OceanSeek · 寻海

[玩一局](https://treehaol.github.io/OceanSeek/) · [放大珠江口](https://treehaol.github.io/OceanSeek/#pearl) · [海水调查](https://treehaol.github.io/OceanSeek/#samples) · [52 秒课堂演示](https://treehaol.github.io/OceanSeek/#demo)

图寻是看图猜地点。寻海把玩法倒过来：给你一颗地球，找一片离陆地最远的海。

## 三次机会，你能离岸多远？

点击海面，按住光点可以拖动。确定落点后，从你选的地方往外画一个圆。圆碰到的第一块陆地决定了分数，哪怕那只是一座小岛。三次取最好成绩，最后看看你的圆和尼莫点的圆能差多少。

点成绩可以回看每一次尝试。游玩进度在本页的三个模式之间保留。个人纪录保存在当前浏览器里。

## 从珠江口到尼莫点

在[自由探索](https://treehaol.github.io/OceanSeek/#free)里打开珠江口，看看广州、深圳和香港之间的海岸线。点海面测距，点橙色标记看最近的岸。放大镜可以搜索地名或输入纬度、经度，例如 `22.2, 113.8`。图层菜单能切换地名、海岸线和经纬网，也能调亮地图。

点“搜索最远的海”，浏览器从覆盖全球的粗网格开始计算，只把有希望打破纪录的格子继续细分。回放中的橙点来自搜索过程，青色点阵展示各个距离门槛下的海域分布。到达[尼莫点](https://treehaol.github.io/OceanSeek/#nemo)后，点三个岛名可以逐一放大。

## 两艘帆船带回来的海水

2018 年 3 月，环球帆船赛的两艘船从这片海经过。以尼莫点为圆心，在半径约 2,688 公里的圆里，有四份海水样本的平均采水位置。猜猜有几份检出了微塑料，再点编号查看原始记录。

[全部 95 份记录](https://treehaol.github.io/OceanSeek/#log)按平均采水位置距尼莫点的距离排列。拖动滑块可以比较不同海域的浓度和过滤水量。地图右上角的资料页还讲了船员怎么取水，以及浙江台州的渔民怎样处理废旧渔网。

## 操作和离线运行

拖动旋转，滚轮或双指缩放。键盘 1、2、3 切换模式。选中地球仪后，用方向键旋转，加减号缩放，Enter 在球心落点。Esc 退出课堂演示并回到原来的位置。

整个网站是静态文件。下载仓库 ZIP 并完整解压，打开 `index.html` 即可离线使用。在线版从 GitHub Pages 的 main 分支根目录发布。

* 地球影像：[NASA Earth Observatory, Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/)，2004 年 8 月地形和海底地貌版。首屏为 5400 × 2700 底图，放大后按需载入 10800 × 5400 和 43200 × 21600 两级分片。WebGL 2 和 Canvas 2D 均可显示。
* 海岸与地名：[数据、精度及复算方法](geo/SOURCES.md)。测距与轮廓显示使用同一批海岸线段。地名用于定位，部分小岛在这套海岸数据里会被略去。
* 航海记录：[NOAA NCEI 0170967](https://www.ncei.noaa.gov/archive/accession/0170967) 和 [Tanhua 等，2020](https://doi.org/10.1371/journal.pone.0243203)。浓度单位为粒/立方米，± 后为原研究报告的不确定度。
* 测试：执行 `node geo/build/check.cjs`，打开 `geo/build/check-detail.html` 检查海岸和地名。
