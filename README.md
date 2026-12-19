# OceanSeek · 寻海

[玩一局](https://treehaol.github.io/OceanSeek/) · [算法寻海](https://treehaol.github.io/OceanSeek/#algorithm) · [尼莫点的水样](https://treehaol.github.io/OceanSeek/#samples) · [全球海洋塑料存量](https://treehaol.github.io/OceanSeek/#plastic) · [52 秒演示](https://treehaol.github.io/OceanSeek/#demo)

图寻是看图猜地点。寻海把玩法倒过来：给你一颗地球，找一片离陆地最远的海。

[寻海目录](https://treehaol.github.io/OceanSeek/?p=guide)按汇报顺序收录游戏、算法演示、调查地图和六篇图文。也可以从网页右上角的书本图标进入。

* [洋流模拟](https://treehaol.github.io/OceanSeek/?p=currents)：查看整个太平洋，或放大日本、澳大利亚附近的洋流。可以暂停、拖动进度，降到半速或四分之一速。片段取自 [NASA 科学可视化工作室的 ECCO-2 模拟](https://svs.gsfc.nasa.gov/5479/)，制作：Greg Shirah、Horace Mitchell。
* [渔船回港](https://treehaol.github.io/OceanSeek/?p=port)与[手机壳溯源](https://treehaol.github.io/OceanSeek/?p=trace)：从浙江台州渔民带回港的旧网，到大陈岛回收的一批塑料。
* [一套光盘和尼莫点](https://treehaol.github.io/OceanSeek/?p=code)与[船上的三层滤网](https://treehaol.github.io/OceanSeek/?p=filter)：读卢卡泰拉公开的 C 程序片段，了解环球帆船赛的采水方法。
* [摄影师与作品](https://treehaol.github.io/OceanSeek/?p=photo)与[仔鱼胃里的碎片和细丝](https://treehaol.github.io/OceanSeek/?p=fish)：查看夏威夷岛近海的采样故事、摄影作品和仔鱼解剖结果。图文页使用本站绘制的示意图，原始照片、视频和报道通过外链查看。

## 反向图寻

点击海面，按住光点可以拖动。确定落点后，从你选的地方往外画一个圆。圆碰到的第一块陆地决定了分数，哪怕那只是一座小岛。三次取最高分，最后看看你的圆和尼莫点的圆能差多少。

点选三次记录可以回看每一次尝试。切换模式时会保留这一局的分数。个人纪录保存在当前浏览器里。

还可以[放大珠江口](https://treehaol.github.io/OceanSeek/#pearl)，看看广州、深圳和香港之间的海岸线。点击海面测距，点橙色标记看最近的岸。放大镜可以搜索地名或输入纬度、经度，例如 `22.2, 113.8`。图层菜单能切换地名、海岸线和经纬网，也能调亮地图。

## 搜索算法

[算法寻海](https://treehaol.github.io/OceanSeek/#algorithm)把一次实际搜索整理成八步。先试全球 72 格的中心。某格里的任何一个点能达到的离岸距离，都有一个上限：中心点的离岸距离，加上从中心到格内各处所需路程的上界。连这个上限都赶不上当前纪录的格子，可以直接排除。把留下的每一格分为四格，继续算。

可从第一个算例[排除南极洲旁的一格](https://treehaol.github.io/OceanSeek/?p=prune)，也可直接看[南太平洋一格分成四格](https://treehaol.github.io/OceanSeek/?p=divide)。第七步可以拖动滑块看第 4 至 19 轮的细节。

在[尼莫点地图](https://treehaol.github.io/OceanSeek/?p=nemo)上把鼠标移到岛名或圆周上的小岛，手机轻点岛名，可以读到海鸟调查、海水采样和海冰研究，点来源可读原文。点击“放大查看”可看海岸线。游戏中还可以寻找亨德森岛、皮特凯恩岛、复活节岛等地。九个地点的资料在 `islands-data.js`。莫图努伊岛和萨拉戈麦斯岛的采样记录从 NOAA 数据按球面距离筛选，马赫岛介绍引用的是南极多处海域的研究。

## 计分与历史分数

每局在海上选三个点，取离岸最远的一次计分：`min(1000, round(1000 × 离岸公里数 / 2688.22))`。

第三次落点确认后，当前浏览器自动保存本局分数和最远离岸距离。打开[历史分数](https://treehaol.github.io/OceanSeek/?p=history)，可以查看个人最佳和最近 20 局的记录。

课堂活动时，完成一局后点「提交上榜」，填昵称并提交。[课堂榜](https://treehaol.github.io/OceanSeek/?p=board)按分数排名，同分并列。[投屏页](https://treehaol.github.io/OceanSeek/screen.html)显示游戏二维码，每 3 秒刷新，最多展示前 200 人。

只有主动提交才会发送昵称、本局的三个地图落点和浏览器随机标识。服务器复算离岸距离，按标识的摘要保存最高分、最远距离、昵称和更新时间。可用原浏览器撤回上榜记录，个人历史保留。更换浏览器或清除站点数据会失去原标识。

## 海水里的微塑料

课堂可以直接打开[颗粒与铅芯的尺寸对比](https://treehaol.github.io/OceanSeek/?p=size)、[四份水样的浓度](https://treehaol.github.io/OceanSeek/?p=count)和[台州回收点](https://treehaol.github.io/OceanSeek/?p=recycle)。回收金额按[《瞭望》2025 年大陈岛报道](https://lw.news.cn/20250616/74b220c9d82d42b7b820d26c464df886/c.html)中的价格换算，在浏览器本地完成。

2018 年 3 月 25 日，阿克苏诺贝尔号驶过南太平洋。船上这份水样的平均采水位置距离尼莫点约 594 公里。把它的坐标交给游戏里的测距程序，算出最近的陆地在约 2,311 公里外。研究人员在这份水样里检出了微塑料。[查看圆内四份帆船水样](https://treehaol.github.io/OceanSeek/#near)，其中三份的平均采水位置离岸超过 2,000 公里，四份都检出了微塑料。

[全球分布图](https://treehaol.github.io/OceanSeek/#distribution)展示每月海面非纤维微塑料的多年平均估算。颜色越暖，浓度越高。估算来自 [Isobe 等（2021），附件 3](https://doi.org/10.1186/s43591-021-00013-z)，结合 2000–2019 年采样和 1993–2018 年风浪气候资料。原始 Level 3pm 网格为经度 5° × 纬度 2°。颜色在有值的格内按对数尺度平滑过渡，点击返回原网格值。缺值海区沿用底图，测得的零值单独保留。

[实测位置](https://treehaol.github.io/OceanSeek/#stations)采用 [Nyadjro 等，NOAA NCEI 0306475](https://doi.org/10.25921/v8gj-k896) 的 Ocean Surface PS 和 CS 图层（2026-12-15 访问）。1972–2024 年共 16,183 条记录。缩小时合并屏幕上重叠的圆点；同一坐标可切换不同记录。各航次网孔和采样方法不同。

[尼莫点周围的观测](https://treehaol.github.io/OceanSeek/#circle)：按球面距离筛选半径 2,688 公里内的记录，21 个位置共 36 条，其中 33 条浓度大于零，包含下述帆船赛的四份样本。

点地图下的「试选补采点」，程序会在这个范围内找一片缺少观测的海域。沿用网格搜索，每个候选中心的半径取两个距离中较小的一个：到最近采样位置的距离，以及到研究区域边界的距离。这样橙色圆完全落在研究区内，内部没有现有采样位置。用本站这批记录计算，圆心约在南纬 39.65°、西经 127.52°，半径约 1,611 公里。这是按观测覆盖给出的选址示例，橙色表示采样空白，水样浓度要靠实际测量。

[环球航线](https://treehaol.github.io/OceanSeek/#log)使用 NOAA 两张平均位置表。95 条记录中有 89 条的浓度大于零。圆点标出平均采水位置，实心表示检出微塑料，空心表示记录值为零。点地图上的采水位置，或点正文中的「95 份样本」，可按编号查阅浓度和过滤水量。原论文正文另有 96 份滤样、93 份检出的统计。

[帆船赛南太平洋航段](https://treehaol.github.io/OceanSeek/#near)半径约 2,688 公里的圆里有四份样本的平均位置。点开颗粒示意图，比较每立方米浓度、实际过滤水量和不确定度。切到颗粒大小，可以把碎片和自动铅笔芯放在同一比例下看。

[全球海洋塑料存量](https://treehaol.github.io/OceanSeek/#plastic)用 [UNEP 的全球海洋塑料存量估计](https://www.unep.org/en/what-we-do/ocean-seas-and-coasts/ecosystem-degradation-pollution/plastic-pollution-marine-litter)做单独的量级换算。按每辆车长 10 米、载重 10 吨，滑动估计值就能看到车队总长度相当于多少个[赤道周长](https://education.nationalgeographic.org/resource/equator/)。这里计算的是各种尺寸的塑料总量。

### 数据复算

* 将[月均数据包](https://static-content.springer.com/esm/art%3A10.1186%2Fs43591-021-00013-z/MediaObjects/43591_2021_13_MOESM3_ESM.zip)中的 Level3pmR1.csv 交给 `node tools/build-months.mjs 路径/Level3pmR1.csv`。按月重排为北到南、从 180°W 起的 16 位小端整数，以千分之一粒/立方米为单位，65535 表示原表的 -9999。数据改编、再编码与地图着色遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。
* `node tools/build-surface.mjs` 读取 NOAA 两张在线表，保留坐标、浓度、年份和出处。[数据库目录](https://catalog.data.gov/dataset/the-noaa-ncei-global-marine-microplastics-harmonized-database-during-1972-04-20-to-present)标明 CC0。后续更新可能改变记录数。

## 操作和离线运行

拖动旋转，滚轮或双指缩放。键盘 1、2、3 切换模式。选中地球仪后，用方向键旋转，加减号缩放，Enter 在球心落点。Esc 退出演示并回到原来的位置。

整个网站是静态文件。下载仓库 ZIP 并完整解压，打开 `index.html` 即可离线使用。在线版从 GitHub Pages 的 main 分支根目录发布。

* 地球影像：[NASA Earth Observatory, Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/)，2004 年 8 月地形和海底地貌版。首屏使用 2048 × 1024 的 WebP 预览，放大后依次载入 5400 × 2700 底图、 10800 × 5400 和 43200 × 21600 两级分片。WebGL 2 和 Canvas 2D 均可显示。
* 启动资源：图文页与洋流模拟可直接打开，切到地图时再加载地球。`node tools/build-overview.cjs` 用原始海岸线生成 `geo/overview.js`，内含海陆遮罩和演示用坐标的测距结果。自选位置时调入完整海岸线计算距离。
* 海岸与地名：[数据、精度及复算方法](geo/SOURCES.md)。测距与轮廓显示使用同一批海岸线段。地名用于定位，部分小岛在这套海岸数据里会被略去。
* 航海记录：[NOAA NCEI 0170967](https://www.ncei.noaa.gov/archive/accession/0170967) 和 [Tanhua 等，2020](https://doi.org/10.1371/journal.pone.0243203)。浓度单位为粒/立方米，± 后为原研究报告的不确定度。
* 测试：执行 `node geo/build/check.cjs`，打开 `geo/build/check-detail.html` 检查海岸和地名。
