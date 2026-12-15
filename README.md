# OceanSeek · 寻海

[玩一局](https://treehaol.github.io/OceanSeek/) · [算法寻海](https://treehaol.github.io/OceanSeek/#algorithm) · [塑料调查](https://treehaol.github.io/OceanSeek/#samples) · [全球海洋塑料存量](https://treehaol.github.io/OceanSeek/#plastic) · [52 秒课堂演示](https://treehaol.github.io/OceanSeek/#demo)

图寻是看图猜地点。寻海把玩法倒过来：给你一颗地球，找一片离陆地最远的海。

## 三次机会，你能离岸多远？

点击海面，按住光点可以拖动。确定落点后，从你选的地方往外画一个圆。圆碰到的第一块陆地决定了分数，哪怕那只是一座小岛。三次取最好成绩，最后看看你的圆和尼莫点的圆能差多少。

点成绩可以回看每一次尝试。切换模式时会保留这一局的成绩。个人纪录保存在当前浏览器里。

还可以[放大珠江口](https://treehaol.github.io/OceanSeek/#pearl)，看看广州、深圳和香港之间的海岸线。点击海面测距，点橙色标记看最近的岸。放大镜可以搜索地名或输入纬度、经度，例如 `22.2, 113.8`。图层菜单能切换地名、海岸线和经纬网，也能调亮地图。

## 电脑怎样找到离岸最远的海？

[算法寻海](https://treehaol.github.io/OceanSeek/#algorithm)把一次实际搜索整理成八步。先试全球 72 格的中心。某格里的任何一个点能达到的离岸距离，都有一个上限：中心点的离岸距离，加上从中心到格内各处所需路程的上界。连这个上限都赶不上当前纪录的格子，可以直接排除。把留下的每一格分为四格，继续算。

可逐步查看被排除的格子和保留的格子，或自动播放。第七步可以拖动滑块看第 4 至 19 轮的细节。最后点岛名可以放大观察尼莫点周围最近的三处陆地。

## 海水里的微塑料

[环球航线](https://treehaol.github.io/OceanSeek/#samples)使用 NOAA 两张平均位置表。95 条记录中有 89 条的浓度大于零。圆点标出平均采水位置，实心表示检出微塑料，空心表示记录值为零。点地图上的采水位置，或点正文中的「95 份样本」，可按编号查阅浓度和过滤水量。原论文正文另有 96 份滤样、93 份检出的统计。

[尼莫点周围](https://treehaol.github.io/OceanSeek/#near)半径约 2,688 公里的圆里有四份样本的平均位置。点开颗粒示意图，比较每立方米浓度、实际过滤水量和不确定度。切到颗粒大小，可以把碎片和自动铅笔芯放在同一比例下看。

[全球有多少塑料？](https://treehaol.github.io/OceanSeek/#plastic)用 [UNEP 的全球海洋塑料存量估计](https://www.unep.org/en/what-we-do/ocean-seas-and-coasts/ecosystem-degradation-pollution/plastic-pollution-marine-litter)做单独的量级换算。按每辆车长 10 米、载重 10 吨，滑动估计值就能看到车队总长度相当于多少个[赤道周长](https://education.nationalgeographic.org/resource/equator/)。这里计算的是各种尺寸的塑料总量。

## 操作和离线运行

拖动旋转，滚轮或双指缩放。键盘 1、2、3 切换模式。选中地球仪后，用方向键旋转，加减号缩放，Enter 在球心落点。Esc 退出课堂演示并回到原来的位置。

整个网站是静态文件。下载仓库 ZIP 并完整解压，打开 `index.html` 即可离线使用。在线版从 GitHub Pages 的 main 分支根目录发布。

* 地球影像：[NASA Earth Observatory, Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/)，2004 年 8 月地形和海底地貌版。首屏为 5400 × 2700 底图，放大后按需载入 10800 × 5400 和 43200 × 21600 两级分片。WebGL 2 和 Canvas 2D 均可显示。
* 海岸与地名：[数据、精度及复算方法](geo/SOURCES.md)。测距与轮廓显示使用同一批海岸线段。地名用于定位，部分小岛在这套海岸数据里会被略去。
* 航海记录：[NOAA NCEI 0170967](https://www.ncei.noaa.gov/archive/accession/0170967) 和 [Tanhua 等，2020](https://doi.org/10.1371/journal.pone.0243203)。浓度单位为粒/立方米，± 后为原研究报告的不确定度。
* 测试：执行 `node geo/build/check.cjs`，打开 `geo/build/check-detail.html` 检查海岸和地名。
