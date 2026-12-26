import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { Resvg } from "@resvg/resvg-js";

test(
  "Windows icon contains the current artwork at each desktop scale",
  { timeout: 20000 },
  () => {
    const ico = readFileSync("build/yoyo.ico");
    const svg = readFileSync("build/yoyo.svg");
    const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
    expect(ico.readUInt32LE(0)).toBe(65536);
    expect(ico.readUInt16LE(4)).toBe(sizes.length);
    sizes.forEach((size, i) => {
      const entry = 6 + i * 16;
      expect(ico[entry] || 256).toBe(size);
      const offset = ico.readUInt32LE(entry + 12);
      const image = ico.subarray(offset, offset + ico.readUInt32LE(entry + 8));
      const expected = new Resvg(svg, {
        fitTo: { mode: "width", value: size },
      });
      expect(image.equals(expected.render().asPng())).toBe(true);
    });
  },
);
