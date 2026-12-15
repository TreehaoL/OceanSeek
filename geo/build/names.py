"""Prepare Chinese physical labels and nearby coastal settlements for the offline globe."""
import ctypes
import json
from pathlib import Path
import struct
import subprocess
import sys
import urllib.request
from zipfile import ZipFile

import numpy as np
import shapely

HERE = Path(__file__).resolve().parent
WATER = {'sea': '海域', 'bay': '海湾', 'gulf': '海湾', 'channel': '海峡', 'strait': '海峡'}
LAND = {'island': '岛屿', 'island group': '群岛', 'cape': '海角'}


if sys.platform == 'win32':
    def simplified(name):
        out = ctypes.create_unicode_buffer(len(name) + 2)
        ctypes.windll.kernel32.LCMapStringW(0x804, 0x2000000, name, len(name), out, len(out))
        return out.value
else:
    from opencc import OpenCC
    simplified = OpenCC('t2s').convert


def records(name):
    layer = 'ne_10m_' + name
    archive = HERE / (layer + '.zip')
    if not archive.exists():
        group = 'cultural' if name == 'populated_places' else 'physical'
        url = 'https://naturalearth.s3.amazonaws.com/10m_' + group + '/' + archive.name
        urllib.request.urlretrieve(url, archive)
    with ZipFile(archive) as z:
        dbf = z.read(layer + '.dbf')
        shapes = z.read(layer + '.shp')
    count, start, length = struct.unpack_from('<IHH', dbf, 4)
    fields = [(dbf[i:i+11].split(b'\0')[0].decode().upper(), dbf[i+16])
              for i in range(32, start-1, 32)]
    index = 100
    for i in range(count):
        attrs = {}
        field = start + i * length + 1
        for key, size in fields:
            if key in ('NAME_ZH', 'FEATURECLA', 'SCALERANK'):
                attrs[key] = dbf[field:field+size].decode('utf8').strip()
            field += size
        size = struct.unpack_from('>I', shapes, index+4)[0] * 2
        shape = memoryview(shapes)[index+8:index+8+size]
        index += 8 + size
        if attrs['NAME_ZH']:
            yield attrs['FEATURECLA'].lower(), simplified(attrs['NAME_ZH']), int(attrs['SCALERANK']), shape


def center(shape):
    shape_type = struct.unpack_from('<I', shape)[0]
    if shape_type == 1:
        return struct.unpack_from('<dd', shape, 4)
    assert shape_type == 5
    n, size = struct.unpack_from('<ii', shape, 36)
    ends = np.frombuffer(shape, '<i4', n, 44)[1:]
    xy = np.frombuffer(shape, '<f8', size*2, 44+n*4).reshape(-1, 2)
    poly = max((shapely.Polygon(part) for part in np.split(xy, ends)), key=lambda p: p.area)
    p = poly.centroid if poly.contains(poly.centroid) else poly.representative_point()
    return p.x, p.y


def physical():
    for dataset in ['geography_marine_polys', 'geography_regions_points', 'geography_regions_polys']:
        for key, name, rank, shape in records(dataset):
            kind = WATER.get(key) or LAND.get(key)
            if not kind or len(name) > 10 or name in {
                '南海海峡','北海海峡','里海','裏海','廖内拱门','迈耶克拱门','达连隘口',
                '哥伦比亚','日本','菲律宾','新西兰','台湾','臺湾','大溪地','万那杜',
                '玻里尼西亚','西南角','科克斯岛','夏洛特皇后群岛','福克兰群岛','法塔克角'
            }:
                continue
            lon, lat = center(shape)
            if kind == '群岛' and not name.endswith(('群岛','列岛','环礁','诸岛')):
                continue
            if kind == '岛屿' and not name.endswith(('岛','环礁')):
                continue
            if kind == '海角' and not name.endswith(('角','岬')):
                continue
            zoom = max(3, min(24, round(1.45 ** rank * 2)))
            if kind in ('海湾','海峡','海角'):
                zoom = max(7, zoom)
            yield [name, kind, round(lat, 5), round(lon, 5), zoom]
    for feature, name, rank, shape in records('populated_places'):
        if feature in ('historic place', 'meteorological station', 'scientific station'):
            continue
        name = name.removesuffix('市')
        if (len(name) < 2 or len(name) > 8 or not name.isalpha()
                or name.endswith(('市社', '都会区', '区', '县', '政府', '群岛'))):
            continue
        lon, lat = center(shape)
        yield [name, '城市', round(lat, 5), round(lon, 5), min(32, 4 + rank * 3)]


# Cartographic anchors, not administrative centroids. The rounded positions
# are checked against the same coastline used by the browser.
FOCUS = """
太平洋 大洋 0 -156 1
北太平洋 大洋 30 -168 2
南太平洋 大洋 -30 -135 2
印度洋 大洋 -13 82 1
大西洋 大洋 2 -24 1
南大西洋 大洋 -32 -15 2
北大西洋 大洋 30 -42 2
北冰洋 大洋 85 5 1
南大洋 大洋 -61 77 1
南海 海域 14 114 2
东海 海域 28.8 125.2 3
黄海 海域 35 123.5 4
渤海 海域 38.7 120.0 5
珊瑚海 海域 -17.3 155 3
菲律宾海 海域 18.5 134.6 3
地中海 海域 35.4 18 3
加勒比海 海域 15 -75 3
白令海 海域 57 -177 3
白令海峡 海峡 65.75 -168.85 6
德雷克海峡 海峡 -58.8 -64 5
台湾海峡 海峡 24.3 119.25 5
琼州海峡 海峡 20.15 110.3 8
巴士海峡 海峡 21.55 121.2 9
吕宋海峡 海峡 20.55 120.25 6
马六甲海峡 海峡 3.95 99.6 5
霍尔木兹海峡 海峡 26.55 56.4 7
直布罗陀海峡 海峡 35.96 -5.57 7
北部湾 海湾 19.4 107.7 5
北海 海域 56.4 3.5 5
杭州湾 海湾 30.35 121.55 8
珠江口 河口 22.24 113.78 5
长江口 河口 31.35 122.07 9
大亚湾 海湾 22.58 114.68 14
大鹏湾 海湾 22.48 114.39 23
伶仃洋 海湾 22.51 113.72 28
深圳湾 海湾 22.47 113.95 40
红海湾 海湾 22.55 115.25 20
雷州半岛 半岛 20.85 110.09 11
海南岛 岛屿 19.16 109.7 4
台湾岛 岛屿 23.65 120.98 4
澎湖列岛 群岛 23.56 119.57 14
舟山群岛 群岛 30.04 122.17 11
崇明岛 岛屿 31.62 121.61 20
香港岛 岛屿 22.26 114.19 35
大屿山 岛屿 22.26 113.95 30
南澳岛 岛屿 23.43 117.05 15
海陵岛 岛屿 21.61 111.93 20
东海岛 岛屿 21.01 110.43 25
上川岛 岛屿 21.77 112.79 26
下川岛 岛屿 21.65 112.61 37
万山群岛 群岛 21.95 113.9 16
横琴岛 岛屿 22.12 113.49 42
东沙群岛 群岛 20.69 116.75 7
西沙群岛 群岛 16.55 112.0 6
中沙群岛 群岛 15.8 114.4 8
南沙群岛 群岛 10.0 114.36 6
永兴岛 岛屿 16.8333 112.34 14
东沙岛 岛屿 20.7 116.71667 19
黄岩岛 岛屿 15.15 117.75 12
太平岛 岛屿 10.38 114.365 18
钓鱼岛 岛屿 25.74333 123.47333 13
吕宋岛 岛屿 16.4 121.14 5
棉兰老岛 岛屿 7.83 125.2 7
巴拉望岛 岛屿 9.73 118.54 7
加里曼丹岛 岛屿 0.42 114.24 4
苏门答腊岛 岛屿 -0.5 101.5 4
爪哇岛 岛屿 -7.32 110.04 4
新几内亚岛 岛屿 -5.9 141.2 4
本州岛 岛屿 36.55 138.1 5
九州岛 岛屿 32.8 131 7
四国岛 岛屿 33.78 133.55 9
北海道 岛屿 43.51 142.63 5
冲绳岛 岛屿 26.46 127.85 10
关岛 岛屿 13.46 144.77 7
马里亚纳群岛 群岛 16.8 145.67 4
马绍尔群岛 群岛 8.6 168.5 4
夏威夷群岛 群岛 21.1 -157.3 2
夏威夷岛 岛屿 19.6 -155.53 6
瓦胡岛 岛屿 21.48 -158.0 9
中途岛 岛屿 28.21 -177.37 5
大溪地岛 岛屿 -17.65 -149.43 4
斐济群岛 群岛 -17.6 178.6 3
所罗门群岛 群岛 -8.65 159.5 4
萨摩亚群岛 群岛 -13.83 -171.8 4
汤加群岛 群岛 -19.8 -174.6 5
皮特凯恩岛 岛屿 -25.07 -130.1 5
复活节岛 岛屿 -27.11 -109.35 3
加拉帕戈斯群岛 群岛 -0.51 -90.95 4
新西兰北岛 岛屿 -38.62 175.93 4
新西兰南岛 岛屿 -43.73 170.27 4
合恩角 海角 -55.98 -67.27 4
好望角 海角 -34.36 18.47 4
广州 城市 23.129 113.264 4
深圳 城市 22.543 114.058 7
香港 城市 22.31 114.17 5
澳门 城市 22.2 113.54 10
珠海 城市 22.28 113.57 9
中山 城市 22.52 113.39 18
东莞 城市 23.02 113.75 17
佛山 城市 23.02 113.12 24
江门 城市 22.58 113.08 20
惠州 城市 23.11 114.42 14
汕尾 城市 22.78 115.37 14
汕头 城市 23.36 116.68 8
湛江 城市 21.27 110.36 8
阳江 城市 21.86 111.98 14
茂名 城市 21.66 110.93 17
北海 城市 21.48 109.12 10
海口 城市 20.03 110.33 8
三亚 城市 18.25 109.51 8
厦门 城市 24.48 118.09 8
福州 城市 26.07 119.30 9
台北 城市 25.04 121.56 8
高雄 城市 22.63 120.3 10
上海 城市 31.23 121.47 4
青岛 城市 36.07 120.38 6
大连 城市 38.92 121.61 7
天津 城市 39.09 117.20 7
悉尼 城市 -33.86 151.21 5
奥克兰 城市 -36.85 174.76 5
檀香山 城市 21.31 -157.86 6
东京 城市 35.68 139.69 4
新加坡 城市 1.31 103.83 5
马尼拉 城市 14.60 120.98 6
洛杉矶 城市 34.05 -118.24 4
旧金山 城市 37.77 -122.42 5
温哥华 城市 49.28 -123.12 5
纽约 城市 40.71 -74.01 4
利马 城市 -12.05 -77.04 5
"""


def prepare():
    entries, reserved = [], set()
    for line in FOCUS.strip().splitlines():
        name, kind, lat, lon, zoom = line.split()
        entries.append([name, kind, float(lat), float(lon), int(zoom)])
        reserved.add(name)
    blocked = {'婆罗洲','亚历山大塞尔扣克岛','皮特肯岛','大溪地岛','中途群岛','欧胡岛',
               '科隆群岛','南岛','北岛','香港特别行政区','澳门特别行政区','台北县','高雄县'}
    entries.extend(entry for entry in physical() if entry[0] not in reserved | blocked)
    check = """
    global.window = global;
    require('./earth-data.js');
    require('./geo.js');
    const data = JSON.parse(require('fs').readFileSync(0, 'utf8'));
    process.stdout.write(JSON.stringify(data.map(([lat,lon]) => OSGeo.query(lat,lon))));
    """
    checked = json.loads(subprocess.check_output(
        ['node','-e',check], cwd=HERE.parent, input=json.dumps([e[2:4] for e in entries]).encode()))
    seen = {}
    for entry, loc in zip(entries, checked):
        name, kind, lat, lon, zoom = entry
        if name not in reserved:
            if kind == '城市' and (loc['km'] > 35 or (not loc['land'] and loc['km'] > 3)):
                continue
            if kind in WATER.values() and loc['land']:
                continue
            if kind in ('岛屿','海角') and not loc['land'] and loc['km'] > 5:
                continue
            if kind == '海角' and loc['km'] > 12:
                continue
        if any(abs(lat-x) < 2 and abs((lon-y+180)%360-180) < 2 for x,y in seen.get(name, [])):
            continue
        seen.setdefault(name, []).append((lat,lon))
        yield entry


if __name__ == '__main__':
    labels = sorted(prepare(), key=lambda entry: entry[4])
    text = ',\n'.join(json.dumps(e, ensure_ascii=False, separators=(',',':')) for e in labels)
    (HERE.parent / 'names.js').write_text(
        '// Natural Earth and regional anchors. See geo/SOURCES.md\nwindow.OSNames = [\n' +
        text + '\n];\n', encoding='utf8')
    print(len(labels), 'labels')
