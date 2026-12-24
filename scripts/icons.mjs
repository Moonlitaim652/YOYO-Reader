import { Resvg } from "@resvg/resvg-js";
import { readFileSync, writeFileSync } from "node:fs";

const svg = readFileSync("build/yoyo.svg");
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
const images = sizes.map((size, index) => {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
  const entry = 6 + index * 16;
  directory[entry] = directory[entry + 1] = size % 256;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(png.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += png.length;
  return png;
});
writeFileSync("build/yoyo.ico", Buffer.concat([directory, ...images]));
writeFileSync("build/yoyo.png", images.at(-1));
