"""Encode the Tamlwit mark as a macOS ICNS with PNG representations."""
import math
import struct
import sys
import zlib


def sample(x, y):
    if math.hypot(max(29 - x, x - 99, 0), max(29 - y, y - 99, 0)) > 25:
        return (0, 0, 0, 0)
    diamond = abs(abs(x - 64) + abs(y - 64) - 41) < 4.95
    crossbar = math.hypot(max(46 - x, x - 82, 0), y - 54) < 3.5
    stem = math.hypot(x - 64, max(54 - y, y - 82, 0)) < 3.5
    return (240, 219, 164, 255) if diamond or crossbar or stem else (21, 60, 54, 255)


def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))


def png(size):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            rows.extend(sample((x + 0.5) * 128 / size, (y + 0.5) * 128 / size))
    return (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
        + chunk(b'IDAT', zlib.compress(rows))
        + chunk(b'IEND', b'')
    )


def record(tag, content):
    return tag + struct.pack('>I', len(content) + 8) + content


representations = [(16, b'icp4'), (32, b'icp5'), (64, b'icp6'), (128, b'ic07'),
                   (256, b'ic08'), (512, b'ic09'), (1024, b'ic10')]
with open(sys.argv[1], 'wb') as output:
    output.write(record(b'icns', b''.join(record(tag, png(size)) for size, tag in representations)))
