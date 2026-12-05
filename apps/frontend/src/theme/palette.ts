import type { MantineColorsTuple } from "@mantine/core";

/**
 * The dark scheme's neutral scale. Mantine's default dark greys (#242424 body, #2e2e2e inputs) read
 * muddy next to photos; this one is near-black like Immich and Google Photos, with one step per
 * surface: 9 page (`--mantine-color-body` uses 7), 6 raised surfaces and inputs, 5 hover, 4 borders.
 * Index 0 is the main text colour, 2 the dimmed text.
 */
export const DARK_SCALE: MantineColorsTuple = [
  "#ececee",
  "#c4c4ca",
  "#9a9aa2",
  "#7c7c85",
  "#37373d",
  "#2a2a2f",
  "#1f1f23",
  "#0b0b0d",
  "#09090b",
  "#060608",
];

/**
 * The app's accent, used as the primary colour and nowhere else: primary buttons and the icon of a
 * selected nav item. An indigo ramp rather than Mantine's blue, because photos carry every hue and a
 * mid-blue collides with skies and water. Two contrasts hold this ramp together, both measured
 * against the WCAG table (4.5:1 for text under 18pt): white on 6 is 5.06:1 for the light scheme's
 * filled primary, and 9 on 2 is 7.14:1 for the dark scheme's, which puts dark text on the pastel
 * (cssVariables.ts sets --mantine-primary-color-contrast per scheme). The anchor in 6 is 4.68:1 on
 * the light page.
 */
export const BRAND_SCALE: MantineColorsTuple = [
  "#f0f2ff",
  "#e0e4ff",
  "#c6ceff",
  "#a8b4fe",
  "#8a96ff",
  "#7581f2",
  "#5a63d2",
  "#4b54bd",
  "#3c449b",
  "#2e3478",
];

/** Secondary text in the light scheme: Mantine's gray 6 is 3.2:1 on the page, this is 5.5:1. */
export const LIGHT_DIMMED = "#5f6670";

/** Main text in the light scheme: a soft near-black like Apple's #1d1d1f, not pure black. */
export const LIGHT_TEXT = "#1b1b1f";

export const LIGHT_WARNING_TEXT = "#b34700";

export const AVATAR_TINTS = ["blue", "indigo", "teal", "green", "grape", "cyan", "violet", "gray"] as const;
