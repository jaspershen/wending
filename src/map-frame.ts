import { span, depth } from "./atlas-data.ts";

// All map layers, including absolutely positioned labels and march lines,
// share a single scale. At 1× the whole world fits inside the visible area.
export function mapFrame(w: number, h: number, zoom: number) {
  const k = Math.min(Math.max(w, 1) / span, Math.max(h, 1) / depth) * zoom;
  return { width: span * k, height: depth * k };
}

// A centered board can be smaller than its viewport in either dimension.
// In that case the center of that axis is always the midpoint of the map.
export function mapCenter(offset: number, viewport: number, extent: number) {
  return extent <= viewport
    ? 0.5
    : Math.max(0, Math.min(1, (offset + viewport / 2) / extent));
}
