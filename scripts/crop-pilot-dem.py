import json
import math
from pathlib import Path

from PIL import Image


def main():
    directory = Path(__file__).resolve().parent.parent / "map-data" / "adalar-odunpazari"
    source = directory / "copernicus-glo30-N39E030.tif"
    # Wider than the building pilot so the terrain can blend at the edges.
    west, south, east, north = 30.506, 39.758, 30.532, 39.771
    with Image.open(source) as image:
        dx, dy, _ = image.tag_v2[33550]
        pixel_x, pixel_y, _, lon, lat, _ = image.tag_v2[33922]
        geokeys = image.tag_v2[34735]
        keys = {tuple(geokeys[i:i+4]) for i in range(4, len(geokeys), 4)}
        if (2048, 0, 1, 4326) not in keys or (1025, 0, 1, 2) not in keys:
            raise ValueError("Expected a WGS84 GeoTIFF with point samples.")
        lon -= pixel_x * dx
        lat += pixel_y * dy
        left = math.ceil((west - lon) / dx)
        right = math.floor((east - lon) / dx) + 1
        top = math.ceil((lat - north) / dy)
        bottom = math.floor((lat - south) / dy) + 1
        if not (0 <= left < right <= image.width and 0 <= top < bottom <= image.height):
            raise ValueError("The GeoTIFF does not cover the pilot area.")
        scene = image.crop((left, top, right, bottom))
        pixels = scene.get_flattened_data() if hasattr(scene, "get_flattened_data") else scene.getdata()
        heights = [round(float(value), 2) for value in pixels]
    if not heights or any(not math.isfinite(value) or value < -500 or value > 9000 for value in heights):
        raise ValueError("The crop contains missing or invalid elevations.")
    result = {
        "source": "Copernicus DEM GLO-30 Public, tile N39E030",
        "registration": "point",
        "west": lon + left * dx,
        "north": lat - top * dy,
        "longitudeStep": dx,
        "latitudeStep": -dy,
        "cols": right - left,
        "rows": bottom - top,
        "metres": heights,
    }
    output = directory / "elevation-glo30.json"
    output.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"{result['cols']} x {result['rows']}: {min(heights):.2f} to {max(heights):.2f} m")


if __name__ == "__main__":
    main()
