export const MIN_GARDEN_ZOOM = 1;
export const MAX_GARDEN_ZOOM = 2.6;

export interface Point2D {
  x: number;
  y: number;
}

export function clampZoomScale(scale: number, maxScale = MAX_GARDEN_ZOOM): number {
  if (!Number.isFinite(scale)) return MIN_GARDEN_ZOOM;
  return Math.min(maxScale, Math.max(MIN_GARDEN_ZOOM, Number(scale.toFixed(3))));
}

export function clampPanOffset(
  x: number,
  y: number,
  scale: number,
  width: number,
  height: number
): Point2D {
  if (scale <= MIN_GARDEN_ZOOM + 0.005 || width <= 0 || height <= 0) {
    return { x: 0, y: 0 };
  }
  const maxX = ((scale - 1) * width) / 2;
  const maxY = ((scale - 1) * height) / 2;
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

export function computePinchDistance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
