import test from "node:test";
import assert from "node:assert/strict";
import { mapFrame, mapCenter } from "./map-frame.ts";
import { span, depth } from "./atlas-data.ts";

const screens = [
  [393, 584],
  [390, 654],
  [390, 542],
  [320, 450],
  [844, 281],
  [667, 115],
  [1024, 604],
  [1300, 656],
  [960, 960],
];
const near = (x: number, y: number) =>
  assert.ok(Math.abs(x - y) < 1e-7, x + " ≠ " + y);
test("竖屏全图、州城面板与横屏均完整容纳疆域，至少一边贴合", () => {
  for (const [w, h] of screens) {
    const { width, height } = mapFrame(w, h, 1);
    assert.ok(width <= w + 1e-7 && height <= h + 1e-7);
    near(Math.min(w - width, h - height), 0);
    near(width / height, span / depth);
  }
  near(mapFrame(393, 584, 1).height, (393 * 1454) / 1470);
});
test("全部缩放档位使用相同横纵比例，放大时标记与底图同倍率移动", () => {
  for (const [w, h] of screens) {
    const fit = mapFrame(w, h, 1);
    for (const factor of [1, 1.75, 3, 5, 8, 12]) {
      const { width, height } = mapFrame(w, h, factor);
      near(width / span, height / depth);
      near(width / fit.width, factor);
      near(height / fit.height, factor);
    }
  }
});
test("居中留边不偏移焦点，已拖动的地图按原位置放大", () => {
  near(mapCenter(0, 584, 389), 0.5);
  near(mapCenter(0, 844, 284), 0.5);
  near(mapCenter(0, 390, 390), 0.5);
  const center = mapCenter(300, 390, 1170);
  near(center, 495 / 1170);
  near(mapCenter(center * 1950 - 195, 390, 1950), center);
});
