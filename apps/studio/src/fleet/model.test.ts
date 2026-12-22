import { describe, expect, it } from "vitest";

import {
  addFleetBot,
  defaultFleetStore,
  loadFleetStore,
  normalizeFleetBot,
  normalizeWhiteLabel,
  removeFleetBot,
  roleCan,
  routeCrossBotEvent,
  saveFleetStore,
  validateCrossBotEvent,
  whiteLabelCss,
} from "./model";

describe("stage 35 multi-bot fleet, roles, cross-bot events and white-label", () => {
  it("validates roles/permissions", () => {
    expect(roleCan("owner", "manageMembers")).toBe(true);
    expect(roleCan("admin", "manageMembers")).toBe(false);
    expect(roleCan("builder", "deploy")).toBe(false);
    expect(roleCan("viewer", "viewAnalytics")).toBe(true);
    expect(roleCan("viewer", "editBlocks")).toBe(false);
  });

  it("normalizes and limits fleet bots without storing secrets", () => {
    expect(normalizeFleetBot({ name: "Shop bot", tokenEnv: "bad env" })).toBeNull();
    expect(normalizeFleetBot({ name: "Shop bot", tokenEnv: "SHOP_BOT_TOKEN=secret" })).toBeNull();
    const bot = normalizeFleetBot({
      name: "Shop bot",
      username: "@shop_bot",
      tokenEnv: "SHOP_BOT_TOKEN",
      sharedDatabase: "shop db",
    });
    expect(bot).toMatchObject({
      id: "bot-shop-bot",
      username: "shop_bot",
      sharedDatabase: "shop-db",
    });
    let store = defaultFleetStore();
    store = addFleetBot(store, bot!).store;
    expect(addFleetBot(store, bot!).ok).toBe(false);
    const second = normalizeFleetBot({ name: "Help bot", tokenEnv: "HELP_BOT_TOKEN" })!;
    store = addFleetBot(store, second).store;
    expect(store.bots).toHaveLength(2);
    expect(JSON.stringify(store)).not.toContain("=secret");
    saveFleetStore(store);
    expect(loadFleetStore().bots).toHaveLength(2);
    expect(removeFleetBot(store, bot!.id).bots.map((item) => item.id)).toEqual([second.id]);
  });

  it("validates and routes cross-bot events", () => {
    let store = defaultFleetStore();
    const a = normalizeFleetBot({ name: "Alpha bot", tokenEnv: "A_TOKEN" })!;
    const b = normalizeFleetBot({ name: "Beta bot", tokenEnv: "B_TOKEN" })!;
    store = addFleetBot(addFleetBot(store, a).store, b).store;
    expect(
      validateCrossBotEvent(store, { fromBotId: a.id, toBotId: a.id, event: "order.paid" }),
    ).toEqual({ ok: false, error: "same-bot" });
    const routed = validateCrossBotEvent(store, {
      fromBotId: a.id,
      toBotId: b.id,
      event: "order.paid",
    });
    expect(routed.ok).toBe(true);
    if (!routed.ok) return;
    expect(routeCrossBotEvent(routed.store, a.id, "order.paid", "x".repeat(5000))).toEqual({
      targets: [b.id],
      payload: "x".repeat(4000),
    });
    expect(routeCrossBotEvent(routed.store, a.id, "missing", "x").targets).toEqual([]);
  });

  it("normalizes white-label branding and rejects unsafe values", () => {
    expect(
      normalizeWhiteLabel({
        studioName: "Acme Bots",
        accent: "red;",
        supportUrl: "http://insecure",
      }),
    ).toEqual({
      studioName: "Acme Bots",
      accent: "#5B3FD6",
      supportUrl: "https://example.com/support",
    });
    expect(
      whiteLabelCss({ studioName: "Acme", accent: "#ff0000", supportUrl: "https://acme.test" }),
    ).toContain("--color-primary: #ff0000");
  });
});
