import type { IconName } from "@botforge/ui";

export interface StarterSource {
  kind: "template" | "example";
  id: string;
  name: string;
}

export type StarterTone =
  | "messages"
  | "shop-payments"
  | "ai"
  | "internet-api"
  | "discord"
  | "automation"
  | "game2d"
  | "variables-lists"
  | "users-groups"
  | "games-economy";

export interface StarterViewItem {
  id: string;
  name: string;
  description: string;
  icon: IconName;
  tone: StarterTone;
}
