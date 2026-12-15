"""Convert Natural Earth land polygons to an offline median-split shoreline index."""
import base64
import csv
import hashlib
import json
import struct
import urllib.request
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import shapely as shp


ROOT = Path(__file__).resolve().parent
SCALE = 10000
LEAF = 16
NOAA = 'https://www.ncei.noaa.gov/data/oceans/archive/arc0119/0170967/4.4/data/1-data/MicroPlasticData/'


def read_rings(layer):
    name = 'ne_10m_' + layer
    path = ROOT / (name + '.zip')
    if not path.exists():
        urllib.request.urlretrieve('https://naturalearth.s3.amazonaws.com/10m_physical/' + path.name, path)
    with ZipFile(path) as z:
        data = z.read(name + '.shp')
    print(name, hashlib.sha256(data).hexdigest())
    # Each ESRI type-5 record encodes part offsets followed by little-endian XY pairs.
    i = 100
    while i < len(data):
        length = struct.unpack_from('>i', data, i + 4)[0] * 2
        i += 8
        assert struct.unpack_from('<i', data, i)[0] == 5
        count, size = struct.unpack_from('<ii', data, i + 36)
        parts = np.frombuffer(data, '<i4', count, i + 44)
        xy = np.frombuffer(data, '<f8', size * 2, i + 44 + 4 * count).reshape(-1, 2)
        yield from np.split(xy, parts[1:])
        i += length


def shore():
    rings = list(read_rings('land')) + list(read_rings('minor_islands'))
    # Natural Earth's Null Island is a geocoding sentinel at 0 N, 0 E.
    rings = [ring for ring in rings if np.abs(ring).max() >= .01]
    # Dissolve artificial seams between neighboring continental pieces.
    polygons = shp.polygons(shp.linearrings(np.vstack(rings),
        indices=np.repeat(np.arange(len(rings)), [len(r) for r in rings])))
    geom = shp.union_all(shp.make_valid(polygons))
    polys = shp.get_parts(geom)
    borders = shp.get_exterior_ring(polys)
    coords, indices = shp.get_coordinates(borders, return_index=True)
    coords = np.rint(coords * SCALE).astype(np.int32)
    a, b = coords[:-1], coords[1:]
    valid = ((indices[:-1] == indices[1:]) & (a != b).any(axis=1)
             & ~((abs(a[:, 0]) == 180 * SCALE) & (a[:, 0] == b[:, 0]))
             & ~((a[:, 1] <= -899999) & (b[:, 1] <= -899999)))
    edges = np.hstack([a[valid], b[valid]])
    print('rings, polygons, edges:', len(rings), len(polys), len(edges))
    print('max degree delta:', np.abs(edges[:, :2]-edges[:, 2:]).max(axis=0)/SCALE)
    return edges


def order_segments(edges):
    pos = (edges[:, :2] + edges[:, 2:]) / (2 * SCALE)
    ids = np.arange(len(pos))

    def sort(section):
        if len(section) <= LEAF:
            return
        coords = pos[section]
        axis = np.ptp(coords, axis=0).argmax()
        pivot = len(section) // 2
        section[:] = section[coords[:, axis].argpartition(pivot)]
        sort(section[:pivot])
        sort(section[pivot:])

    sort(ids)
    return edges[ids]


def encode(edges):
    points = edges.reshape(-1, 2)
    delta = np.diff(points, axis=0, prepend=[[0, 0]])
    data = bytearray()
    for v in ((delta << 1) ^ (delta >> 31)).ravel().tolist():
        while v >= 128:
            data.append(128 | (v & 127))
            v >>= 7
        data.append(v)
    return base64.b64encode(data).decode('ascii')


def samples():
    for ship in ['TurnTheTideOnPlastic', 'AkzoNobel']:
        path = ROOT / ('GEOMAR_Gutekunst_Tanhua_mean_microplastic_data_' + ship + '.csv')
        if not path.exists():
            urllib.request.urlretrieve(NOAA + path.name, path)
        with path.open(encoding='utf-8-sig', newline='') as file:
            rows = csv.reader(file)
            next(rows)
            for row in rows:
                lat, lon, volume, year, month, day, _, _, _, _, conc, yacht, error = row
                date = f'{year}-{int(month):02d}'
                if day != 'NaN':
                    date += f'-{int(day):02d}'
                yield [round(float(lat), 10), round((float(lon)+180) % 360-180, 10),
                       int(conc), int(error), int(yacht),
                       None if volume == 'NaN' else round(float(volume), 3), date]


if __name__ == '__main__':
    edges = order_segments(shore())
    encoded = encode(edges)
    print('encoded chars:', len(encoded))
    out = f'// Natural Earth Land + Minor Islands. See geo/SOURCES.md.\nwindow.OSShore = [{len(edges)}, {LEAF}, {SCALE}, "{encoded}"];\n'
    records = list(samples())
    assert len(records) == 95
    out += '// GEOMAR / NOAA NCEI 0170967, mean filter positions\nwindow.OSFilters = '
    out += json.dumps(records, separators=(',', ':'), allow_nan=False) + ';\n'
    (ROOT.parent / 'earth-data.js').write_text(out, encoding='ascii')
