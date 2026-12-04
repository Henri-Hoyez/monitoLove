import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pngToIco from "png-to-ico";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = join(root, "public", "icons");
const svg = await readFile(join(iconsDir, "icon.svg"));

await mkdir(iconsDir, { recursive: true });

const pngFiles = [
  ["apple-touch-icon.png", 180],
  ["icon-192x192.png", 192],
  ["icon-512x512.png", 512],
];

for (const [name, size] of pngFiles) {
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(join(iconsDir, name));
}

const icoPngs = await Promise.all(
  [16, 32, 48].map((size) =>
    sharp(svg, { density: 384 }).resize(size, size).png().toBuffer(),
  ),
);
await writeFile(join(iconsDir, "favicon.ico"), await pngToIco(icoPngs));
console.log("Icônes écrites dans public/icons/");
