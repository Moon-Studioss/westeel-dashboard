export type Part = { label: string; value: number };

/** Donut slices: largest first, empty parts dropped; past six, the tail folds into "Other" so colours never repeat. */
export function topParts(parts: Part[], max = 6): Part[] {
  const sorted = parts.filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length <= max) return sorted;
  const rest = sorted.slice(max - 1).reduce((sum, p) => sum + p.value, 0);
  return [...sorted.slice(0, max - 1), { label: "Other", value: rest }];
}
