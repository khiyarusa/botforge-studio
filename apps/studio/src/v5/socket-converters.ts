import type { SocketType } from "@botforge/blocks";

export interface SocketConverter {
  id: string;
  from: SocketType;
  to: SocketType;
  blockType: string;
  title: { en: string; fa: string };
}

export const SOCKET_CONVERTERS: readonly SocketConverter[] = [
  {
    id: "number-to-text",
    from: "number",
    to: "text",
    blockType: "number_to_text",
    title: { en: "Turn number into text", fa: "عدد را به متن تبدیل کن" },
  },
  {
    id: "list-to-number",
    from: "list",
    to: "number",
    blockType: "list_length",
    title: { en: "Count list items", fa: "تعداد آیتم‌های فهرست" },
  },
  {
    id: "message-to-text",
    from: "message",
    to: "text",
    blockType: "message_text",
    title: { en: "Read message text", fa: "متن پیام را بخوان" },
  },
];

export function converterFor(offered: SocketType, wanted: SocketType): SocketConverter | undefined {
  return SOCKET_CONVERTERS.find((item) => item.from === offered && item.to === wanted);
}

export function converterForIssue(issue: {
  kind: string;
  wanted?: SocketType;
  offered?: SocketType;
}): SocketConverter | undefined {
  if (issue.kind !== "wrong-type" || !issue.offered || !issue.wanted) return undefined;
  return converterFor(issue.offered, issue.wanted);
}

export function socketMismatchMessage(
  offered: SocketType,
  wanted: SocketType,
): { en: string; fa: string; converter?: SocketConverter } {
  const converter = converterFor(offered, wanted);
  const enConverter = converter
    ? `One click can add "${converter.title.en}" to fix it.`
    : "Add a helper block that gives the right type.";
  const faConverter = converter
    ? `با یک کلیک «${converter.title.fa}» را اضافه کن تا درست شود.`
    : "یک بلوک کمکی اضافه کن که نوع درست را بدهد.";
  return {
    en: `This socket needs ${wanted}, but that block gives ${offered}. ${enConverter}`,
    fa: `این سوکت ${wanted} می‌خواهد، اما آن بلوک ${offered} می‌دهد. ${faConverter}`,
    ...(converter ? { converter } : {}),
  };
}
