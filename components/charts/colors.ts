/**
 * Chart colours for the black & white staff theme. They are CSS variables
 * (set in globals.css for light and dark), so charts follow the theme.
 * Grill = full ink, Brew = mid grey: far apart in lightness, so they read
 * apart in both themes and for colour-blind readers; every chart also labels
 * them by name, so identity never depends on shade alone.
 * Magnitude bars use full ink; there is only one series in those charts.
 */
export const CHART = {
  grill: "var(--chart-1)",
  brew: "var(--chart-2)",
  magnitude: "var(--chart-1)",
  grid: "var(--chart-grid)",
} as const;
