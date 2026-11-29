// Rebuild the landing page's licensed stroke portraits as native animation frames.
// Run from the repository root: node apps/mobile/scripts/generate-auth-portraits.cjs
const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");

const root = path.resolve(__dirname, "../../..");
const source = fs.readFileSync(path.join(root, "apps/web/src/components/landing-ui/content.ts"), "utf8");
const pngPackage = fs.readdirSync(path.join(root, "node_modules/.pnpm")).find((entry) => entry.startsWith("pngjs@"));
if (!pngPackage) throw new Error("pngjs is required to generate auth portrait frames");
const { PNG } = require(path.join(root, "node_modules/.pnpm", pngPackage, "node_modules/pngjs"));
const destination = path.join(root, "apps/mobile/assets/auth/frames");
fs.mkdirSync(destination, { recursive: true });
const width = 400, height = 467, count = 15;
const entries = [...source.matchAll(/src: "\/landing\/([^\"]+)",[^\n]*?crop: (\[[^\]]+\]), outline: (\[\[[^\n]+?\]\])/g)];
if (entries.length !== 5) throw new Error(`Expected five portrait definitions; found ${entries.length}`);

function inside(x, y, polygon) {
  let found = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) found = !found;
  }
  return found;
}
function edgeFade(x, y, polygon) {
  let distance = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    distance = Math.min(distance, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  }
  return Math.min(1, distance / 19);
}
function random(seed) {
  const number = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return number - Math.floor(number);
}
function stroke(png, x, y, length, rgba) {
  const left = Math.round(x - length / 2), top = Math.round(y);
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < length; dx++) {
    const px = left + dx, py = top + dy;
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    const i = (py * width + px) * 4;
    png.data[i] = rgba[0]; png.data[i + 1] = rgba[1]; png.data[i + 2] = rgba[2]; png.data[i + 3] = rgba[3];
  }
}

for (const [portraitIndex, match] of entries.entries()) {
  const file = path.join(root, "apps/web/public/landing", match[1]);
  const [cx, cy, cw, ch] = JSON.parse(match[2]);
  const polygon = JSON.parse(match[3]).map(([x, y]) => [(x - cx) / cw * width, (y - cy) / ch * height]);
  const image = cp.spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `crop=${cw}:${ch}:${cx}:${cy},scale=${width}:${height}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 64 * 1024 * 1024 });
  if (image.status !== 0 || image.stdout.length !== width * height * 3) throw new Error(`Could not sample ${file}: ${image.stderr}`);
  const backing = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!inside(x, y, polygon)) continue;
    const i = (y * width + x) * 3, o = (y * width + x) * 4;
    const shade = Math.round((image.stdout[i] * .2126 + image.stdout[i + 1] * .7152 + image.stdout[i + 2] * .0722) * .85);
    backing[o] = shade; backing[o + 1] = shade; backing[o + 2] = shade;
    backing[o + 3] = Math.round(115 * edgeFade(x, y, polygon) * Math.min(1, y / 15, (height - y) / 30));
  }
  const points = [];
  for (let y = 3; y < height - 3; y += 3) for (let x = 3; x < width - 3; x += 4) {
    if (!inside(x, y, polygon)) continue;
    const i = (y * width + x) * 3;
    const r = image.stdout[i], g = image.stdout[i + 1], b = image.stdout[i + 2];
    const light = (.2126 * r + .7152 * g + .0722 * b) / 255;
    const below = Math.min(height - 1, y + 5);
    const n = (below * width + x) * 3;
    const next = (.2126 * image.stdout[n] + .7152 * image.stdout[n + 1] + .0722 * image.stdout[n + 2]) / 255;
    const edge = Math.min(1, Math.abs(light - next) * 3);
    const textile = Math.max(r, g, b) - Math.min(r, g, b) > Math.max(55, Math.max(r, g, b) * .6) && y > height * .48;
    const tone = Math.min(1, Math.pow(1 - light, 1.1) + edge * .16);
    const density = textile ? Math.max(.55, tone) : tone;
    const seed = x * 11 + y * 37 + portraitIndex * 7919;
    const angle = random(seed) * Math.PI * 2;
    points.push({ x, y, startX: width / 2 + Math.cos(angle) * (170 + random(seed + 1) * 120),
      startY: height / 2 + Math.sin(angle) * (200 + random(seed + 2) * 100),
      length: Math.max(1, Math.round(.8 + density * 3.8)), alpha: Math.round((textile ? .94 : .16 + Math.pow(density, .7) * .74) * 255),
      textile, fade: Math.min(1, (height - y) / 45, y / 15) * edgeFade(x, y, polygon) });
  }
  for (let frame = 0; frame < count; frame++) {
    const progress = frame / (count - 1), blend = progress * progress * (3 - 2 * progress);
    const png = new PNG({ width, height, colorType: 6 });
    for (let pixel = 0; pixel < backing.length; pixel += 4) {
      png.data[pixel] = backing[pixel]; png.data[pixel + 1] = backing[pixel + 1]; png.data[pixel + 2] = backing[pixel + 2];
      png.data[pixel + 3] = Math.round(backing[pixel + 3] * blend);
    }
    for (const point of points) {
      const x = point.startX + (point.x - point.startX) * blend;
      const y = point.startY + (point.y - point.startY) * blend;
      stroke(png, x, y, point.length, point.textile ? [201, 91, 38, Math.round(point.alpha * point.fade)] : [27, 59, 48, Math.round(point.alpha * point.fade)]);
    }
    fs.writeFileSync(path.join(destination, `portrait-${portraitIndex}-${frame}.png`), PNG.sync.write(png));
  }
  console.log(`Generated ${count} frames for ${match[1]}`);
}
const lines = ["// Generated by scripts/generate-auth-portraits.cjs", "export const authFrames = ["];
for (let portrait = 0; portrait < entries.length; portrait++) {
  lines.push("  [");
  for (let frame = 0; frame < count; frame++) lines.push(`    require("../assets/auth/frames/portrait-${portrait}-${frame}.png"),`);
  lines.push("  ],");
}
lines.push("] as const;", "");
fs.writeFileSync(path.join(root, "apps/mobile/src/authFrames.ts"), lines.join("\n"));
