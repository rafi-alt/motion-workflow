import { Easing } from "remotion";
import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";

const jakarta = loadJakarta("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});
const montserrat = loadMontserrat("normal", {
  weights: ["500", "600"],
  subsets: ["latin"],
});

export const FONT = jakarta.fontFamily;
export const FONT_CARD = montserrat.fontFamily;

// Placeholder palette: cool ground, navy ink, one amber accent. Key names are kept from the original build.
export const C = {
  bg: "#F4F6F8",
  grid: "rgba(30, 58, 95, 0.055)",
  pine: "#1E3A5F",
  pineDeep: "#0F1D30",
  night: "#0B1524",
  olive: "#2E4A70",
  sage: "#A8B6C8",
  sageLight: "#CDD6E1",
  sageTint: "#E8EDF3",
  orange: "#E9B44C",
  orangeTint: "#FCF4E2",
  ink: "#141D27",
  body: "#3A4248",
  muted: "#8A929B",
  line: "#E3E7EC",
  white: "#FFFFFF",
  red: "#D9473F",
  redTint: "#FBEAE8",
  green: "#4FB477",
};

export const SHADOW =
  "0 2px 6px rgba(20, 29, 39, 0.05), 0 22px 48px rgba(20, 29, 39, 0.09)";

export const E = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
};
