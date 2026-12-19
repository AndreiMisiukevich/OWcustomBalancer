// Offline pixel-art primitives. Only the indexed PNG strips ship to the browser.
// Run with Node 24, no canvas or graphics libraries required.
import { crc32, deflateSync } from "node:zlib";

// At 2x the mounting rails overlap each team border by 17px.
export const W = 128, H = 72;
const palette = [0];
export function color(hex) {
  const value = parseInt(hex, 16);
  if (!palette.includes(value)) palette.push(value);
  return palette.indexOf(value);
}
let pixels;
let left = 0, right = W;
export function clipX(x0,x1,draw) {
  left=x0;
  right=x1;
  draw();
  left=0;
  right=W;
}
let matrix = [1, 0, 0, 1, 0, 0];
export function frame(draw) {
  pixels = Buffer.alloc(W * H);
  draw();
  return pixels;
}

export function pose(x, y, facing, angle, draw, height = 1) {
  const old = matrix;
  const [a, b, c, d, tx, ty] = old;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  matrix = [
    a * facing * cos + c * sin, b * facing * cos + d * sin,
    (c * cos - a * facing * sin) * height, (d * cos - b * facing * sin) * height,
    a * x + c * y + tx, b * x + d * y + ty,
  ];
  draw();
  matrix = old;
}

function point(x, y) {
  const [a, b, c, d, tx, ty] = matrix;
  return [Math.round(a * x + c * y + tx), Math.round(b * x + d * y + ty)];
}

function dot(c, x, y) {
  if (x >= left && x < right && y >= 0 && y < H) pixels[y * W + x] = c;
}
function stroke(c, [x, y], [u, v], width = 1) {
  const n = Math.max(1, Math.abs(x - u), Math.abs(y - v));
  const offset = width >> 1;
  for (let i = 0; i <= n; i++) {
    const px = Math.round(x + (u - x) * i / n) - offset;
    const py = Math.round(y + (v - y) * i / n) - offset;
    for (let j = 0; j < width; j++) for (let k = 0; k < width; k++) dot(c, px + j, py + k);
  }
}
export function line(c, x, y, u, v, width) {
  stroke(c, point(x, y), point(u, v), width);
}

export function poly(c, ...coords) {
  const vertices = [];
  for (let i = 0; i < coords.length; i += 2) vertices.push(point(coords[i], coords[i + 1]));
  const ys = vertices.map(p => p[1]);
  const end = Math.min(H, Math.max(...ys));
  for (let y = Math.max(0, Math.min(...ys)); y < end; y++) {
    const cuts = [];
    for (let i = 0; i < vertices.length; i++) {
      const [x1, y1] = vertices[i], [x2, y2] = vertices[(i + 1) % vertices.length];
      if ((y1 > y) !== (y2 > y)) cuts.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      for (let x = Math.ceil(cuts[i]); x <= cuts[i + 1]; x++) dot(c, x, y);
    }
  }
  vertices.forEach((v, i) => stroke(c, v, vertices[(i + 1) % vertices.length]));
}

// Inclusive corners. A chamfer of 1 or 2 gives the armored silhouettes.
export function box(c, l, t, r, b, cut = 0) {
  if (cut) poly(c, l+cut,t, r-cut,t, r,t+cut, r,b-cut, r-cut,b, l+cut,b, l,b-cut, l,t+cut);
  else poly(c, l,t, r,t, r,b, l,b);
}

function u32(n) {
  const out = Buffer.alloc(4);
  out.writeUInt32BE(n);
  return out;
}
function chunk(type, bytes = Buffer.alloc(0)) {
  const data = Buffer.concat([Buffer.from(type), bytes]);
  return Buffer.concat([u32(bytes.length), data, u32(crc32(data))]);
}
export function png(frames) {
  const height = H * frames.length;
  const rows = Buffer.alloc((W + 1) * height);
  for (const [i, pixels] of frames.entries()) {
    for (let y = 0; y < H; y++) pixels.copy(rows, (i * H + y) * (W + 1) + 1, y * W, (y + 1) * W);
  }
  const header = Buffer.concat([u32(W), u32(height), Buffer.from([8,3,0,0,0])]);
  const colors = Buffer.from(palette.flatMap(n => [n >> 16, n >> 8 & 255, n & 255]));
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a","hex"), chunk("IHDR",header), chunk("PLTE",colors),
    chunk("tRNS",Buffer.from([0])), chunk("IDAT",deflateSync(rows,{ level: 9 })), chunk("IEND"),
  ]);
}
