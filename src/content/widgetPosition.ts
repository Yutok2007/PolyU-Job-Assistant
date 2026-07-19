import type { WidgetPosition } from "../types";

export interface WidgetSize {
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export const WIDGET_VIEWPORT_MARGIN = 12;
export const WIDGET_DRAG_THRESHOLD = 5;

export function clampWidgetPosition(
  position: WidgetPosition,
  widget: WidgetSize,
  viewport: ViewportSize,
  margin = WIDGET_VIEWPORT_MARGIN,
): WidgetPosition {
  const halfWidth = Math.min(widget.width / 2, Math.max(0, viewport.width / 2 - margin));
  const halfHeight = Math.min(widget.height / 2, Math.max(0, viewport.height / 2 - margin));
  const minimumX = margin + halfWidth;
  const maximumX = Math.max(minimumX, viewport.width - margin - halfWidth);
  const minimumY = margin + halfHeight;
  const maximumY = Math.max(minimumY, viewport.height - margin - halfHeight);
  return {
    x: Math.min(maximumX, Math.max(minimumX, position.x)),
    y: Math.min(maximumY, Math.max(minimumY, position.y)),
  };
}

export function passedDragThreshold(deltaX: number, deltaY: number): boolean {
  return Math.hypot(deltaX, deltaY) >= WIDGET_DRAG_THRESHOLD;
}
