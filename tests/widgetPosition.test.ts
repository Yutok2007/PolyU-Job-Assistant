import { describe, expect, it } from "vitest";
import { clampWidgetPosition, passedDragThreshold } from "../src/content/widgetPosition";

describe("draggable Job Assistant position", () => {
  it("keeps the whole widget inside the viewport margin", () => {
    expect(clampWidgetPosition(
      { x: 990, y: 790 },
      { width: 200, height: 100 },
      { width: 1_000, height: 800 },
    )).toEqual({ x: 888, y: 738 });
    expect(clampWidgetPosition(
      { x: -20, y: -30 },
      { width: 200, height: 100 },
      { width: 1_000, height: 800 },
    )).toEqual({ x: 112, y: 62 });
  });

  it("distinguishes a drag from a normal click", () => {
    expect(passedDragThreshold(2, 2)).toBe(false);
    expect(passedDragThreshold(3, 4)).toBe(true);
  });
});
