/**
 * Computes an accessible foreground ink color (#141414 or #FFFDF8)
 * for any 6-digit hex badge background using WCAG relative luminance.
 */
export function getContrastInk(hex: string): "#141414" | "#FFFDF8" {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return "#FFFDF8";
  }

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  return luminance > 0.36 ? "#141414" : "#FFFDF8";
}

/**
 * Splits a battle title like "Messi vs Ronaldo" cleanly around "vs"
 * for editorial serif typography formatting.
 */
export function splitEditorialVsTitle(title: string): {
  left: string;
  hasVs: boolean;
  right: string;
} {
  const match = /^(.*?)\s+vs\.?\s+(.*)$/i.exec(title.trim());
  if (!match) {
    return { left: title, hasVs: false, right: "" };
  }
  return { left: match[1]!.trim(), hasVs: true, right: match[2]!.trim() };
}
