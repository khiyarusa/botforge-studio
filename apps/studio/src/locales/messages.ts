import type enMessages from "./en.json";
import { PACKED_EN, PACKED_FA, PACKED_KEYS } from "./packed-locales";

export type Messages = typeof enMessages;
type LocaleTree = { [key: string]: string | number | LocaleTree };

function unpackLocale(values: readonly (string | number)[]): Messages {
  const root: LocaleTree = {};
  for (let index = 0; index < PACKED_KEYS.length; index += 1) {
    const parts = PACKED_KEYS[index]!.split("\u0000");
    let node = root;
    for (let part = 0; part < parts.length - 1; part += 1) {
      const key = parts[part]!;
      const next = node[key];
      if (!next || typeof next !== "object") node[key] = {};
      node = node[key] as LocaleTree;
    }
    node[parts[parts.length - 1]!] = values[index] ?? "";
  }
  return root as unknown as Messages;
}

export const en = unpackLocale(PACKED_EN);
export const fa = unpackLocale(PACKED_FA);
