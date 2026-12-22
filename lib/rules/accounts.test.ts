import { describe, expect, it } from "vitest";
import { closeSteps, fyStart, lastMonths, marginTone, rateHistory, stepState, sumBy, taxDeadlines } from "./accounts";

describe("accounts rules", () => {
  it("lists the last months across a year end", () => {
    expect(lastMonths("2026-02-15", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(lastMonths("2026-12-03", 6)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
  });

  it("starts the financial year on 1 April", () => {
    expect(fyStart("2026-03-31")).toBe("2025-04-01");
    expect(fyStart("2026-04-01")).toBe("2026-04-01");
    expect(fyStart("2026-12-03")).toBe("2026-04-01");
  });

  it("sums paise per key", () => {
    const m = sumBy([{ k: "a", v: 100 }, { k: "b", v: 5 }, { k: "a", v: 50 }], (r) => r.k, (r) => r.v);
    expect([...m]).toEqual([["a", 150], ["b", 5]]);
  });

  it("rates margin against the 15% target", () => {
    expect(marginTone(null)).toBe("neutral");
    expect(marginTone(-2)).toBe("bad");
    expect(marginTone(14.9)).toBe("warn");
    expect(marginTone(15)).toBe("good");
  });

  it("puts a month's TDS and GST dates in the next month, March TDS on 30 April", () => {
    expect(taxDeadlines("2026-11").map((d) => d.due)).toEqual(["2026-12-07", "2026-12-11", "2026-12-20"]);
    expect(taxDeadlines("2026-12").map((d) => d.due)).toEqual(["2027-01-07", "2027-01-11", "2027-01-20"]);
    expect(taxDeadlines("2027-03")[0].due).toBe("2027-04-30");
  });

  it("compares each rate with the last purchase in the same category and unit", () => {
    const o = (id: string, date: string, amount: number, qty: number | null, unit: string | null, cat = "steel", status = "ordered") => ({
      id, category_id: cat, unit, quantity: qty, amount_excl_gst: amount, order_date: date, created_at: "", fulfilment_status: status,
    });
    const h = rateHistory([
      o("c", "2026-11-20", 66000, 1000, "Kg"),
      o("a", "2026-11-01", 60000, 1000, "kg"),
      o("x", "2026-11-10", 1, 1, "kg", "steel", "cancelled"),
      o("b", "2026-11-05", 5000, 100, "sqm", "sheeting"),
      o("n", "2026-11-06", 9000, null, null),
    ]);
    expect(h.get("a")).toEqual({ ratePaise: 6000, changePct: null });
    expect(h.get("c")).toEqual({ ratePaise: 6600, changePct: 10 });
    expect(h.get("b")?.changePct).toBeNull();
    expect(h.has("x") || h.has("n")).toBe(false);
  });

  it("marks close steps done, overdue after the due date, else open", () => {
    expect(closeSteps("2026-11").map((x) => x.key)).toEqual(["tds_on", "gstr1_on", "gstr3b_on", "bank_on", "closed_on"]);
    expect(stepState("2026-12-05", "2026-12-07", "2026-12-20")).toBe("done");
    expect(stepState(null, "2026-12-07", "2026-12-08")).toBe("overdue");
    expect(stepState(null, "2026-12-07", "2026-12-07")).toBe("open");
    expect(stepState(null, null, "2027-02-01")).toBe("open");
  });
});
