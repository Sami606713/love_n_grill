/**
 * Chart colours for the dark staff surface (#151210).
 * Grill/Brew pair validated with the dataviz palette checker (dark mode):
 * lightness band, chroma floor, CVD ΔE 28 and normal-vision ΔE 30 all pass.
 * Magnitude bars use one neutral warm hue so they never read as "Grill".
 */
export const CHART = {
  grill: "#f05a1c",
  brew: "#8a72e6",
  magnitude: "#e0a040",
  grid: "#2a2420",
} as const;
