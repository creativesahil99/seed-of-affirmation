import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  clampPanOffset,
  clampZoomScale,
  computePinchDistance,
  MAX_GARDEN_ZOOM,
  MIN_GARDEN_ZOOM,
  type Point2D,
} from './gardenZoomMath';

const DOUBLE_TAP_ZOOM = 1.85;
const ZOOM_STEP = 0.5;
const DRAG_CLICK_THRESHOLD_PX = 8;
const ZOOM_HINT_STORAGE_KEY = 'seed-garden-zoom-discovered-v1';

function readZoomHintDiscovered(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ZOOM_HINT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markZoomHintDiscovered(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ZOOM_HINT_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

interface ZoomableGardenViewportProps {
  children: ReactNode;
  maxScale?: number;
  showHint?: boolean;
  onExpand?: () => void;
  resetKey?: string | number;
}

/**
 * Pinch-to-zoom, 1-finger pan, double-tap zoom, and quick +/- zoom controls for the living garden.
 * Preserves plant taps (only suppresses click after real drag/pinch motion) and allows normal
 * vertical page scrolling while at 1x zoom.
 */
export function ZoomableGardenViewport({
  children,
  maxScale = MAX_GARDEN_ZOOM,
  showHint = true,
  onExpand,
  resetKey,
}: ZoomableGardenViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, Point2D>>(new Map());
  const gestureRef = useRef<{
    mode: 'idle' | 'pan' | 'pinch';
    startScale: number;
    startPan: Point2D;
    startPoint: Point2D;
    startPinchDist: number;
    startPinchMid: Point2D;
    moved: boolean;
  }>({
    mode: 'idle',
    startScale: 1,
    startPan: { x: 0, y: 0 },
    startPoint: { x: 0, y: 0 },
    startPinchDist: 0,
    startPinchMid: { x: 0, y: 0 },
    moved: false,
  });
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState<Point2D>({ x: 0, y: 0 });
  const [interacting, setInteracting] = useState(false);
  const [hintDiscovered, setHintDiscovered] = useState<boolean>(() => readZoomHintDiscovered());

  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const panRef = useRef(pan);
  panRef.current = pan;

  useEffect(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, [resetKey]);

  const applyZoom = useCallback(
    (nextScaleRaw: number, nextPanRaw?: Point2D) => {
      const nextScale = clampZoomScale(nextScaleRaw, maxScale);
      const rect = containerRef.current?.getBoundingClientRect();
      const width = rect?.width ?? 0;
      const height = rect?.height ?? 0;
      const clampedPan = clampPanOffset(
        nextPanRaw?.x ?? panRef.current.x,
        nextPanRaw?.y ?? panRef.current.y,
        nextScale,
        width,
        height
      );
      setScale(nextScale);
      setPan(clampedPan);
      if (nextScale > MIN_GARDEN_ZOOM + 0.02) {
        setHintDiscovered((prev) => {
          if (!prev) markZoomHintDiscovered();
          return true;
        });
      }
    },
    [maxScale]
  );

  const handleZoomIn = () => applyZoom(scaleRef.current + ZOOM_STEP);
  const handleZoomOut = () => applyZoom(scaleRef.current - ZOOM_STEP);
  const handleReset = () => applyZoom(1, { x: 0, y: 0 });

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Ignore taps on overlay buttons inside the scene
    if ((event.target as HTMLElement | null)?.closest('button.scene-zoom-btn, button.scene-zoom-hint')) {
      return;
    }

    const point = { x: event.clientX, y: event.clientY };
    pointersRef.current.set(event.pointerId, point);
    const active = Array.from(pointersRef.current.values());

    if (active.length === 2) {
      const dist = computePinchDistance(active[0], active[1]);
      gestureRef.current = {
        mode: 'pinch',
        startScale: scaleRef.current,
        startPan: { ...panRef.current },
        startPoint: point,
        startPinchDist: Math.max(dist, 1),
        startPinchMid: {
          x: (active[0].x + active[1].x) / 2,
          y: (active[0].y + active[1].y) / 2,
        },
        moved: true,
      };
      suppressClickRef.current = true;
      setInteracting(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
      return;
    }

    if (active.length === 1) {
      gestureRef.current = {
        mode: scaleRef.current > 1.01 ? 'pan' : 'idle',
        startScale: scaleRef.current,
        startPan: { ...panRef.current },
        startPoint: point,
        startPinchDist: 0,
        startPinchMid: point,
        moved: false,
      };
      if (scaleRef.current > 1.01) {
        setInteracting(true);
      }
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    pointersRef.current.set(event.pointerId, point);
    const active = Array.from(pointersRef.current.values());
    const g = gestureRef.current;

    if (active.length === 2 && g.mode === 'pinch') {
      const dist = computePinchDistance(active[0], active[1]);
      const mid = {
        x: (active[0].x + active[1].x) / 2,
        y: (active[0].y + active[1].y) / 2,
      };
      const nextScale = clampZoomScale(g.startScale * (dist / g.startPinchDist), maxScale);
      const dx = mid.x - g.startPinchMid.x;
      const dy = mid.y - g.startPinchMid.y;
      applyZoom(nextScale, { x: g.startPan.x + dx, y: g.startPan.y + dy });
      return;
    }

    if (active.length === 1 && g.mode === 'pan') {
      const dx = point.x - g.startPoint.x;
      const dy = point.y - g.startPoint.y;
      if (!g.moved && Math.hypot(dx, dy) >= DRAG_CLICK_THRESHOLD_PX) {
        g.moved = true;
        suppressClickRef.current = true;
      }
      if (g.moved) {
        applyZoom(scaleRef.current, { x: g.startPan.x + dx, y: g.startPan.y + dy });
      }
    }
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const wasMoved = gestureRef.current.moved;
    const wasPinch = gestureRef.current.mode === 'pinch';
    pointersRef.current.delete(event.pointerId);

    if (pointersRef.current.size === 0) {
      setInteracting(false);
      gestureRef.current.mode = 'idle';
      gestureRef.current.moved = false;

      // Double-tap on empty sky/lawn toggles close-up zoom (skip if tapping directly on a plant)
      const tappedPlant = Boolean((event.target as HTMLElement | null)?.closest('.garden-plant-hit'));
      const tappedControl = Boolean((event.target as HTMLElement | null)?.closest('button'));
      if (!wasMoved && !wasPinch && !tappedPlant && !tappedControl) {
        const now = Date.now();
        const prev = lastTapRef.current;
        if (
          prev &&
          now - prev.time < 320 &&
          Math.hypot(event.clientX - prev.x, event.clientY - prev.y) < 36
        ) {
          lastTapRef.current = null;
          if (scaleRef.current > 1.15) {
            handleReset();
          } else {
            const rect = containerRef.current?.getBoundingClientRect();
            if (rect) {
              const offsetX = (rect.left + rect.width / 2 - event.clientX) * (DOUBLE_TAP_ZOOM - 1);
              const offsetY = (rect.top + rect.height / 2 - event.clientY) * (DOUBLE_TAP_ZOOM - 1);
              applyZoom(DOUBLE_TAP_ZOOM, { x: offsetX, y: offsetY });
            } else {
              applyZoom(DOUBLE_TAP_ZOOM);
            }
          }
        } else {
          lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
        }
      }

      if (suppressClickRef.current) {
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    }
  };

  const isZoomed = scale > 1.02;

  return (
    <div
      ref={containerRef}
      className={`garden-zoom-viewport ${isZoomed ? 'is-zoomed' : ''} ${interacting ? 'is-interacting' : ''}`}
      data-zoom-scale={scale.toFixed(2)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClickCapture={(event) => {
        if (suppressClickRef.current) {
          event.stopPropagation();
          event.preventDefault();
        }
      }}
    >
      <div
        className="garden-zoom-stage"
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
        }}
      >
        {children}
      </div>

      {showHint && !hintDiscovered && !isZoomed ? (
        <button
          type="button"
          className="scene-zoom-hint"
          aria-label="Pinch or double-tap to zoom in and explore your garden"
          onClick={() => applyZoom(1.6)}
        >
          Pinch or tap to explore
        </button>
      ) : null}

      {isZoomed ? (
        <div className="scene-zoom-bar" role="group" aria-label="Garden zoom controls">
          <button
            type="button"
            className="scene-zoom-btn"
            aria-label="Zoom out garden"
            disabled={scale <= MIN_GARDEN_ZOOM + 0.01}
            onClick={handleZoomOut}
          >
            −
          </button>
          <button
            type="button"
            className="scene-zoom-btn scene-zoom-readout"
            aria-label="Reset garden zoom to 1x"
            onClick={handleReset}
          >
            {scale.toFixed(1)}× · Reset
          </button>
          <button
            type="button"
            className="scene-zoom-btn"
            aria-label="Zoom in garden"
            disabled={scale >= maxScale - 0.01}
            onClick={handleZoomIn}
          >
            +
          </button>
          {onExpand ? (
            <button
              type="button"
              className="scene-zoom-btn scene-zoom-expand"
              aria-label="Open full-screen garden view"
              title="Expand garden"
              onClick={onExpand}
            >
              ⤢
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
