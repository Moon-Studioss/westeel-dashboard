import { describe, it, expect } from "vitest";
import { topParts } from "./chart-parts";

describe("topParts (donut slices)", () => {
  it("sorts largest first and drops empty parts", () => {
    expect(topParts([{ label: "a", value: 1 }, { label: "b", value: 0 }, { label: "c", value: 5 }])).toEqual([
      { label: "c", value: 5 },
      { label: "a", value: 1 },
    ]);
  });

  it("folds everything past the fifth part into Other, keeping the total", () => {
    const parts = Array.from({ length: 8 }, (_, i) => ({ label: `s${i}`, value: 8 - i }));
    const out = topParts(parts);
    expect(out).toHaveLength(6);
    expect(out[5]).toEqual({ label: "Other", value: 3 + 2 + 1 });
    expect(out.reduce((sum, p) => sum + p.value, 0)).toBe(parts.reduce((sum, p) => sum + p.value, 0));
  });
});
