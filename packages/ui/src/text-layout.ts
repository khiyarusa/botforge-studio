/** Shared text-layout contracts for locale and user-provided text. */
export const TEXT_LAYOUT_CLASS = "bf-text";
export const TEXT_LABEL_CLASS = "bf-text-label";
export const TEXT_CODE_CLASS = "bf-text-code";

export interface TextMeasurement {
  text: string;
  width: number;
  height: number;
  fontSize: number;
  lineHeight: number;
  writingMode?: string;
  wordBreak?: string;
}

/**
 * requires: measurements use CSS pixels and a positive font size.
 * ensures: detects only the vertical-letter failure modes; wrapping prose in a
 * readable container is allowed. Empty, icon-sized and off-screen text is not
 * classified by this helper.
 */
export function verticalTextReason(measurement: TextMeasurement): string | null {
  const text = measurement.text.replace(/\s+/g, " ").trim();
  if (text.length < 5 || measurement.width <= 0 || measurement.height <= 0) return null;
  const fontSize = measurement.fontSize > 0 ? measurement.fontSize : 16;
  const lineHeight = measurement.lineHeight > 0 ? measurement.lineHeight : fontSize * 1.3;
  const lines = measurement.height / Math.max(1, lineHeight);
  if (measurement.width < fontSize * 1.2) return "narrow-column";
  if (measurement.writingMode?.startsWith("vertical-")) return "vertical-writing-mode";
  if (measurement.wordBreak === "break-all" && lines > 1) return "word-break-break-all";
  if (text.length <= 40 && lines > 3.2) return "short-label-over-3-lines";
  return null;
}

/**
 * requires: text may contain English, Persian, bidi, emoji or numbers.
 * ensures: true only when the rendered measurement avoids vertical-letter text.
 */
export function hasSafeTextLayout(measurement: TextMeasurement): boolean {
  return verticalTextReason(measurement) === null;
}
