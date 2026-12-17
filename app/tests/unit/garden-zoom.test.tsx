import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clampPanOffset,
  clampZoomScale,
  computePinchDistance,
  MAX_GARDEN_ZOOM,
  MIN_GARDEN_ZOOM,
} from '../../src/features/garden/gardenZoomMath';
import { ZoomableGardenViewport } from '../../src/features/garden/ZoomableGardenViewport';

describe('Batch C — Interactive Garden Zoom, Pan & One-Time Discovery Hint', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('clamps zoom scale and pan offsets safely inside the garden frame', () => {
    expect(clampZoomScale(0.4)).toBe(MIN_GARDEN_ZOOM);
    expect(clampZoomScale(5)).toBe(MAX_GARDEN_ZOOM);
    expect(clampZoomScale(1.75)).toBe(1.75);

    expect(clampPanOffset(50, -30, 1, 400, 240)).toEqual({ x: 0, y: 0 });
    expect(clampPanOffset(500, -500, 2, 400, 240)).toEqual({ x: 200, y: -120 });
    expect(computePinchDistance({ x: 0, y: 0 }, { x: 30, y: 40 })).toBe(50);
  });

  it('shows the dark-glass discovery hint once, reveals zoom controls only while zoomed, and hides the hint permanently after first use', () => {
    const onExpand = vi.fn();
    const onPlantTap = vi.fn();
    const { unmount } = render(
      <ZoomableGardenViewport onExpand={onExpand}>
        <button type="button" onClick={onPlantTap}>
          Plant 1
        </button>
      </ZoomableGardenViewport>
    );

    // At 1.0x on first visit: dark-glass hint is shown, permanent zoom bar is hidden so flowers stay clear
    const hint = screen.getByRole('button', {
      name: /pinch or double-tap to zoom in/i,
    });
    expect(hint).toHaveTextContent('Pinch or tap to explore');
    expect(screen.queryByRole('group', { name: 'Garden zoom controls' })).not.toBeInTheDocument();

    // Tapping the one-time hint zooms in, reveals controls, and dismisses the hint permanently
    fireEvent.click(hint);
    expect(screen.queryByText('Pinch or tap to explore')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset garden zoom to 1x' })).toHaveTextContent(
      '1.6× · Reset'
    );

    // Plant tap still fires while zoomed
    fireEvent.click(screen.getByRole('button', { name: 'Plant 1' }));
    expect(onPlantTap).toHaveBeenCalledTimes(1);

    // Expand triggers full-screen callback
    fireEvent.click(screen.getByRole('button', { name: 'Open full-screen garden view' }));
    expect(onExpand).toHaveBeenCalledTimes(1);

    // Reset returns to 1.0x with ZERO overlay bars or hints left on the flowers
    fireEvent.click(screen.getByRole('button', { name: 'Reset garden zoom to 1x' }));
    expect(screen.queryByRole('group', { name: 'Garden zoom controls' })).not.toBeInTheDocument();
    expect(screen.queryByText('Pinch or tap to explore')).not.toBeInTheDocument();

    // Re-mounting remembers the user already knows how to zoom (hint stays hidden)
    unmount();
    render(
      <ZoomableGardenViewport onExpand={onExpand}>
        <span>Garden</span>
      </ZoomableGardenViewport>
    );
    expect(screen.queryByText('Pinch or tap to explore')).not.toBeInTheDocument();
  });
});
