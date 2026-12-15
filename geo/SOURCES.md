# OceanSeek 地理计算与航海采样数据

网页依次载入 `geo/earth-data.js`、`geo/geo.js`、`geo/names.js`、`geo/detail.js` 即可离线使用地理引擎。算法演示另载入 `geo/solver.css` 和 `map.js` 后的 `geo/solver.js`。距离单位为千米，坐标为十进制度，北纬、东经取正值。

## 海岸数据与搜索

陆地及岛屿边界采用 Natural Earth 的 [Land 5.1.1](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) 和 [Minor Islands 4.1.0](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-minor-islands/)，比例尺为 1:1000 万，[公共领域数据](https://www.naturalearthdata.com/about/terms-of-use/)。预处理合并相邻陆块、移除经度切割线和原点处的 Null Island 制图占位面，保留 435,954 条边。内陆水域算作陆地。地图比例尺影响小岛与局部海岸的细节。

为保留三个微小岛屿的地理信息，加入 [Hrvoje Lukatela 公布的 DCW 近岸顶点](https://www.lukatela.com/pointNemoRevisited/)：迪西环礁的 Pandora 小岛、莫图努伊岛和马赫岛。每处补充一个海岸点。[NOAA](https://oceanservice.noaa.gov/facts/nemo.html) 给出的参考坐标为南纬 48°52.6′、西经 123°23.6′，最近陆地约 2,688 千米。

- `OSGeo.query(lat, lon)` 沿经线向北计数海岸交点，按奇偶性判定海陆。空间索引在三维地心坐标内筛选海岸线段，以线段投影估算近岸坐标，按 WGS84 椭球上的 Vincenty 反解比较候选距离。返回 `land`、`km` 与最近岸的 `lat`、`lon`。陆地点也有离岸距离，计分只取海上点。
- `OSGeo.search()` 从 72 个 30°×30° 网格的中心开始。以“中心到陆地的距离 + 单元内移动距离上界”估计每个网格可达到的最大成绩。将仍可能超过当前最佳值的格子四等分，继续计算。搜索记录只存每次改善的海上坐标和分数。搜索本身只读取海岸几何数据。参考坐标用于结果对照和采样筛选。
- `OSGeo.trace()` 返回同一次搜索的完整逐轮数据。从中心走到格内一点时，到最近陆地的距离最多增加所走的路程。设格子在经纬方向的半宽为 h 度，格内最靠近赤道处的纬度为 φ。按 WGS84 椭球，每度纬差至多 112 千米，每度经差至多 112 × cos(φ) 千米；沿经纬度线性变化的路径，移动距离至多为 112 × h × √(1 + cos²(φ)) 千米。陆地中心的分数为 0。中心分数加上这段路的上界，仍低于历史最高分时，整格排除。其余格子进入下一轮四等分。格子半宽再减半将不超过 0.00005° 时结束。
- `OSSolver` 从上述搜索记录选取 8 个教学步骤。前三轮依次检查 72、216、92 个中心，保留 54、23、6 格。第 7 步可拖动滑块查看第 4 至 19 轮的局部放大图。每个子格用上一轮的格子编号关联父格。全部 19 轮合计计算 1,700 个中心，产生 11 次最佳值更新，最终离岸距离约 2,688.22 千米。

## 放大后的轮廓与中文地名

海岸绘制与测距共用同一批线段和三维空间索引。缩放到 3 倍显示轮廓，6 倍增加深色描边，10 倍起增强线宽。程序依据正射投影视窗和地平线剔除不可见的线段，按缩放级别显示地名，避开界面和已绘制的文字。

基础地名取自 Natural Earth 的 [Physical Labels](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-physical-labels/) 和 [Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) 中文字段。其中岛屿、群岛和海域的区域名称采用图内代表点，城市按到海岸的距离筛选。部分大洋、太平洋岛屿、南海及广东沿海城市的显示中心由制图时手动指定，取概略经纬度。珠江口、广东岛屿、南海诸岛等地名参考[广东省国土空间规划](https://www.gd.gov.cn/attachment/0/540/540798/4335265.pdf)、[广东省海洋生态环境保护“十四五”规划](https://gdee.gd.gov.cn/attachment/0/505/505225/3924737.pdf)、[中国地名委员会标准地名](https://www.fmprc.gov.cn/web/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/dtdmxgfl/202303/P020230313585088793886.pdf)、[南海航行状况研究报告](https://www.shmtu.edu.cn/sites/default/files/hppic/files/2017/nan_hai_hang_xing_zhuang_kuang_yan_jiu_bao_gao_20170825pu_jiang_chu_ban_gao_27.pdf)及[钓鱼岛等岛屿地名与位置](https://www.diaoyudao.org.cn/node_7217571.htm)。

地名层独立于测距几何数据。Natural Earth 可能漏绘小岛，例如东沙岛附近，程序可能高估到最近海岸的距离。`OSDetail.nearest(lat, lon)` 只查 350 千米内的已收录城市、岛屿或海角标注中心，返回该参考地名与输入点间的大圆距离；超出范围返回 `null`。海域名称、群岛整体的标注点和城市地名均不参与离岸计分。

## 航行中的海水样本

来源：[GEOMAR 团队，NOAA NCEI 0170967，版本 4.4](https://www.ncei.noaa.gov/data/oceans/archive/arc0119/0170967/4.4/data/1-data/MicroPlasticData/)，[Tanhua 等，2020，PLOS ONE](https://doi.org/10.1371/journal.pone.0243203) 及[附表 S1](https://doi.org/10.1371/journal.pone.0243203.s001)。

网页加载两艘帆船 `mean_microplastic_data` 文件的全部 95 条记录（84 + 11），存为 `OSGeo.observations`。论文正文记载 96 份，附表与 NOAA 两个公开均值文件各合计 95 条，复算使用后者。每个坐标是一张滤膜对应采水位置的平均值。研究检测的颗粒粒径为 0.1 至 0.5 毫米，取水深度通常在水下 0.5 至 1.5 米。浓度和误差均以粒/立方米计。

按地球平均半径 6,371 千米，以 NOAA 参考点为中心，用半正矢公式求每个平均位置的大圆距离。选出 2,688 千米内的记录，再按距离从近到远排序，得到 `OSGeo.samples`。这一步为课堂复算，四条观测来自 2018 年 3 月的第七航段。四个平均位置距圆心约 594、680、1,147 和 2,531 千米，浓度依次为 41±44、9±10、26±11、13±5 粒/立方米。浓度对应各自采样时段和采水范围。

## 复现

在项目根目录运行 `node geo/build/check.cjs` 检查海陆判定、跨日期变更线、搜索结果、逐格剪枝及四等分、八个回放步骤的绘图调用和采样筛选。测试环境为 Node.js 24。

双击 `geo/build/check-detail.html` 可单独查看珠江口、南海、夏威夷、跨日期变更线等地的海岸和标注。点击海面，橙色圆环标识最近岸，底部显示海岸线像素是否与查询坐标对齐。

重新生成数据需 Python 3、NumPy、Shapely 2.1 和 Node.js。运行 `python geo/build/pack.py`、`python geo/build/names.py`，工具从发布机构下载缺少的源数据，分别生成 `geo/earth-data.js`、`geo/names.js`。中文简化使用 Windows 内置语言映射，其他系统需安装 OpenCC。源文件放在 `geo/build/`，网页运行直接读取打包后的数据。
