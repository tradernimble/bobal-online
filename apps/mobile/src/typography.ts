import { StyleSheet, Text, TextInput, type TextStyle } from "react-native";

/** Body copy in this app is mostly the React Native default of 14. */
export const BODY_FONT_SIZE = 14;

const FAMILY_BY_WEIGHT: Record<string, string> = {
  "100": "DMSans_400Regular",
  "200": "DMSans_400Regular",
  "300": "DMSans_400Regular",
  "400": "DMSans_400Regular",
  "500": "DMSans_500Medium",
  "600": "DMSans_600SemiBold",
  "700": "DMSans_700Bold",
  "800": "DMSans_800ExtraBold",
  "900": "DMSans_900Black",
  normal: "DMSans_400Regular",
  bold: "DMSans_700Bold",
};

function familyFor(style: unknown) {
  const flat = (StyleSheet.flatten(style as TextStyle) ?? {}) as TextStyle;
  const weight = flat.fontWeight == null ? "400" : String(flat.fontWeight);
  return FAMILY_BY_WEIGHT[weight] ?? "DMSans_400Regular";
}

function withDmSans(style: unknown) {
  const family = familyFor(style);
  return [
    { fontFamily: family, fontSize: BODY_FONT_SIZE },
    style,
    { fontFamily: family, fontWeight: "400" as const },
  ];
}

type Renderable = {
  render?: (props: { style?: unknown }, ref: unknown) => unknown;
  __dmSans?: boolean;
};

function patchRender(component: Renderable) {
  if (component.__dmSans || typeof component.render !== "function") return;
  const original = component.render;
  component.render = function render(props: { style?: unknown }, ref: unknown) {
    return original.call(this, { ...props, style: withDmSans(props?.style) }, ref);
  };
  component.__dmSans = true;
}

/** Default every Text and TextInput to DM Sans. Headings keep their own sizes. */
export function installDmSansText() {
  patchRender(Text as unknown as Renderable);
  patchRender(TextInput as unknown as Renderable);
}
