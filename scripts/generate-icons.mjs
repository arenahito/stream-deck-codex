import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const baseDir = "com.github.arenahito.codex.sdPlugin/imgs";

mkdirSync(`${baseDir}/actions/codex-usage`, { recursive: true });

writeIconSet(`${baseDir}/plugin-icon`, makePluginIcon);
writeIconSet(`${baseDir}/actions/codex-usage/icon`, makeActionIcon);
writeIconSet(`${baseDir}/actions/codex-usage/key`, makeKeyIcon);

function writeIconSet(path, factory) {
  writeFileSync(`${path}.png`, factory(144));
  writeFileSync(`${path}@2x.png`, factory(288));
}

function makePluginIcon(size) {
  const image = canvas(size, "#050610");
  circle(image, 72, 72, 48, "#8b5cf6");
  circle(image, 72, 72, 34, "#090a12");
  rect(image, 67, 34, 10, 42, "#f7f7fb");
  rect(image, 72, 69, 34, 10, "#f7f7fb");
  return encodePng(image);
}

function makeActionIcon(size) {
  const image = canvas(size, "#050610");
  rect(image, 30, 34, 34, 10, "#b18cff");
  rect(image, 30, 67, 68, 10, "#8b5cf6");
  rect(image, 30, 100, 84, 10, "#6d5dfc");
  return encodePng(image);
}

function makeKeyIcon(size) {
  const image = canvas(size, "#050610");
  rect(image, 14, 14, 116, 116, "#0d1020");
  rect(image, 24, 88, 72, 7, "#a78bfa");
  rect(image, 24, 54, 62, 7, "#6d5dfc");
  rect(image, 104, 32, 18, 8, "#a78bfa");
  rect(image, 104, 82, 18, 8, "#a78bfa");
  return encodePng(image);
}

function canvas(size, color) {
  const image = {
    pixels: new Uint8Array(size * size * 4),
    scale: size / 144,
    size,
  };
  fill(image, color);
  return image;
}

function fill(image, color) {
  const [r, g, b] = rgb(color);
  for (let i = 0; i < image.pixels.length; i += 4) {
    image.pixels[i] = r;
    image.pixels[i + 1] = g;
    image.pixels[i + 2] = b;
    image.pixels[i + 3] = 255;
  }
}

function rect(image, x, y, width, height, color) {
  const [r, g, b] = rgb(color);
  const left = Math.round(x * image.scale);
  const top = Math.round(y * image.scale);
  const right = Math.round((x + width) * image.scale);
  const bottom = Math.round((y + height) * image.scale);
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) {
      const index = (row * image.size + col) * 4;
      image.pixels[index] = r;
      image.pixels[index + 1] = g;
      image.pixels[index + 2] = b;
      image.pixels[index + 3] = 255;
    }
  }
}

function circle(image, cx, cy, radius, color) {
  const [r, g, b] = rgb(color);
  const centerX = Math.round(cx * image.scale);
  const centerY = Math.round(cy * image.scale);
  const scaledRadius = Math.round(radius * image.scale);
  const radiusSquared = scaledRadius * scaledRadius;
  for (let y = centerY - scaledRadius; y <= centerY + scaledRadius; y++) {
    for (let x = centerX - scaledRadius; x <= centerX + scaledRadius; x++) {
      const dx = x - centerX;
      const dy = y - centerY;
      if (dx * dx + dy * dy <= radiusSquared) {
        const index = (y * image.size + x) * 4;
        image.pixels[index] = r;
        image.pixels[index + 1] = g;
        image.pixels[index + 2] = b;
        image.pixels[index + 3] = 255;
      }
    }
  }
}

function encodePng(image) {
  const scanlines = Buffer.alloc((image.size * 4 + 1) * image.size);
  for (let y = 0; y < image.size; y++) {
    scanlines[y * (image.size * 4 + 1)] = 0;
    Buffer.from(image.pixels.buffer, y * image.size * 4, image.size * 4).copy(
      scanlines,
      y * (image.size * 4 + 1) + 1,
    );
  }

  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.concat([u32(image.size), u32(image.size), Buffer.from([8, 6, 0, 0, 0])])),
    chunk("IDAT", deflateSync(scanlines)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type);
  return Buffer.concat([
    u32(data.length),
    typeBytes,
    data,
    u32(crc32(Buffer.concat([typeBytes, data]))),
  ]);
}

function u32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function rgb(hex) {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}
