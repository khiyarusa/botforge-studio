export type SanitizeMode = "trim" | "lower" | "upper" | "digits" | "alnum" | "strip_html";
export type MaskMode = "email" | "phone" | "card";

export function regexMatches(text: string, pattern: string): boolean {
  try {
    return new RegExp(pattern).test(text);
  } catch {
    return false;
  }
}

export function sanitizeText(text: string, mode: string): string {
  switch (mode as SanitizeMode) {
    case "lower":
      return text.toLocaleLowerCase();
    case "upper":
      return text.toLocaleUpperCase();
    case "digits":
      return text.replace(/[^0-9]/g, "");
    case "alnum":
      return text.replace(/[^A-Za-z0-9]/g, "");
    case "strip_html":
      return text.replace(/<[^>]*>/g, "").trim();
    case "trim":
    default:
      return text.trim();
  }
}

export function maskText(text: string, mode: string): string {
  switch (mode as MaskMode) {
    case "email": {
      const trimmed = text.trim();
      const at = trimmed.indexOf("@");
      if (at > 0) {
        return `${trimmed.slice(0, 1)}***${trimmed.slice(at)}`;
      }
      return `${trimmed.slice(0, 1)}***`;
    }
    case "phone": {
      const digits = text.replace(/[^0-9]/g, "");
      if (digits.length <= 2) {
        return digits.length > 0 ? "*".repeat(digits.length) : "***";
      }
      return `${"*".repeat(digits.length - 2)}${digits.slice(-2)}`;
    }
    case "card":
    default: {
      const digits = text.replace(/[^0-9]/g, "");
      if (digits.length === 0) {
        return "****";
      }
      const visible = digits.length > 4 ? digits.slice(-4) : digits.slice(-1);
      return `${"*".repeat(Math.max(0, digits.length - visible.length))}${visible}`;
    }
  }
}
