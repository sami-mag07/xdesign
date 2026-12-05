import io
import json
import struct
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

GLB = Path(__file__).resolve().parent.parent / "public/models/retro_bedroom.glb"
PLACEHOLDERS = ["Poster1", "Poster2", "Poster3", "Poster4", "Poster5"]
DEVICE_IMAGE = "front"
DEVICE_COLORS = {"BoxChampagne": [0.55, 0.57, 0.62, 1], "BoxFoot": [0.2, 0.21, 0.24, 1]}
FONT = "/System/Library/Fonts/Supplemental/Courier New Bold.ttf"
COLORS = ["#ff8a3d", "#8fa8ff", "#7bd88f", "#ffd166", "#ef6f9a"]


def read_glb(path):
    data = path.read_bytes()
    json_len = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + json_len])
    bin_start = 20 + json_len
    bin_len = struct.unpack_from("<I", data, bin_start)[0]
    return doc, data[bin_start + 8 : bin_start + 8 + bin_len]


def write_glb(path, doc, views):
    chunks, offset = [], 0
    for view, blob in zip(doc["bufferViews"], views):
        view["byteOffset"] = offset
        view["byteLength"] = len(blob)
        padded = blob + b"\x00" * (-len(blob) % 4)
        chunks.append(padded)
        offset += len(padded)
    binary = b"".join(chunks)
    doc["buffers"][0]["byteLength"] = len(binary)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(binary)
    path.write_bytes(
        struct.pack("<III", 0x46546C67, 2, total)
        + struct.pack("<II", len(text), 0x4E4F534A)
        + text
        + struct.pack("<II", len(binary), 0x004E4942)
        + binary
    )


def jpeg(image):
    out = io.BytesIO()
    image.convert("RGB").save(out, "JPEG", quality=88)
    return out.getvalue()


def placeholder(number, color, size):
    scale = 4
    w, h = size[0] // scale, size[1] // scale
    img = Image.new("RGB", (w, h), "#141a2e")
    draw = ImageDraw.Draw(img)
    for x in range(8, w - 8, 8):
        draw.line([(x, 8), (x + 3, 8)], fill=color)
        draw.line([(x, h - 9), (x + 3, h - 9)], fill=color)
    for y in range(8, h - 8, 8):
        draw.line([(8, y), (8, y + 3)], fill=color)
        draw.line([(w - 9, y), (w - 9, y + 3)], fill=color)
    big = ImageFont.truetype(FONT, 120)
    small = ImageFont.truetype(FONT, 22)
    draw.text((w / 2, h / 2 - 24), str(number), font=big, fill=color, anchor="mm")
    draw.text((w / 2, h / 2 + 62), "PLATZHALTER", font=small, fill="#f3ead7", anchor="mm")
    return img.resize(size, Image.NEAREST)


def device_front(size):
    scale = 2
    w, h = size[0] // scale, size[1] // scale
    img = Image.new("RGB", (w, h), "#141a2e")
    draw = ImageDraw.Draw(img)
    for x in range(4, w - 4, 8):
        draw.line([(x, 4), (x + 3, 4)], fill="#5fd0d6")
        draw.line([(x, h - 5), (x + 3, h - 5)], fill="#5fd0d6")
    font = ImageFont.truetype(FONT, 26)
    draw.text((w / 2, h / 2), "PLATZHALTER 6", font=font, fill="#f3ead7", anchor="mm")
    return img.resize(size, Image.NEAREST)


def poster_image_index(doc, poster):
    for material in doc["materials"]:
        if material.get("name") == f"Poster_{poster}":
            texture = material["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            return doc["textures"][texture]["source"]
    raise SystemExit(f"No poster called {poster}")


def main():
    doc, binary = read_glb(GLB)
    views = [
        binary[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]]
        for v in doc["bufferViews"]
    ]

    def image_view(index):
        return doc["images"][index]["bufferView"]

    def size_of(index):
        return Image.open(io.BytesIO(views[image_view(index)])).size

    swaps = dict(arg.split("=", 1) for arg in sys.argv[1:])
    if swaps:
        for poster, file in swaps.items():
            index = poster_image_index(doc, poster)
            fitted = ImageOps.fit(Image.open(file), size_of(index), Image.LANCZOS)
            views[image_view(index)] = jpeg(fitted)
            print(f"{poster}: {file}")
    else:
        for n, poster in enumerate(PLACEHOLDERS):
            index = poster_image_index(doc, poster)
            views[image_view(index)] = jpeg(placeholder(n + 1, COLORS[n], size_of(index)))
            doc["images"][index]["name"] = f"placeholder_{n + 1}"
            print(f"{poster}: placeholder {n + 1}")

    for image in doc["images"]:
        if image.get("name") == DEVICE_IMAGE:
            size = Image.open(io.BytesIO(views[image["bufferView"]])).size
            views[image["bufferView"]] = jpeg(device_front(size))
            image["name"] = "placeholder_6"
            print("Box: placeholder 6")
    for material in doc["materials"]:
        if material.get("name") in DEVICE_COLORS:
            material["pbrMetallicRoughness"]["baseColorFactor"] = DEVICE_COLORS[material["name"]]

    write_glb(GLB, doc, views)


if __name__ == "__main__":
    main()
