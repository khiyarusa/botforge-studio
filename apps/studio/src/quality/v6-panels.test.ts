import { CORE_BLOCKS } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { ContractError } from "../v6/contracts";
import { explainBlock } from "../learning/block-explain";
import {
  PANEL_MAX_WIDTH,
  PANEL_MIN_WIDTH,
  V6_PANEL_IDS,
  defaultPanelState,
  loadPanelState,
  panelStorageKey,
  reducePanel,
  savePanelState,
  validPanelState,
  type PanelAction,
} from "../v6/panel-state";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("v6 panel state machine", () => {
  it("stays valid over 500 random open/close/pin/resize sequences", () => {
    const random = makeRandom(0x6000_0062);
    let state = defaultPanelState();
    for (let index = 0; index < 500; index += 1) {
      const kind = Math.floor(random() * 5);
      const panel = V6_PANEL_IDS[Math.floor(random() * V6_PANEL_IDS.length)]!;
      const action: PanelAction =
        kind === 0
          ? { type: "open", panel, pinned: random() > 0.7 }
          : kind === 1
            ? { type: "close" }
            : kind === 2
              ? { type: "toggle", panel }
              : kind === 3
                ? { type: "toggle-pin" }
                : { type: "resize", width: Math.round(random() * 600 - 100) };
      state = reducePanel(state, action);
      expect(validPanelState(state)).toBe(true);
      expect(state.width).toBeGreaterThanOrEqual(PANEL_MIN_WIDTH);
      expect(state.width).toBeLessThanOrEqual(PANEL_MAX_WIDTH);
      if (state.pinned) expect(state.open).not.toBeNull();
    }
  });

  it("keeps only one panel open and rejects invalid actions/widths", () => {
    let state = defaultPanelState();
    state = reducePanel(state, { type: "open", panel: "help" });
    state = reducePanel(state, { type: "open", panel: "simulator" });
    expect(state.open).toBe("simulator");
    state = reducePanel(state, { type: "toggle-pin" });
    expect(state.pinned).toBe(true);
    state = reducePanel(state, { type: "close" });
    expect(state).toEqual({ open: null, pinned: false, width: state.width });
    expect(() => reducePanel(state, { type: "resize", width: Number.NaN })).not.toThrow();
    expect(() => reducePanel(state, { type: "open", panel: "nope" as never })).toThrow(
      ContractError,
    );
  });

  it("persists and restores panel state per project", () => {
    window.localStorage.clear();
    let state = defaultPanelState();
    state = reducePanel(state, { type: "open", panel: "inspector", pinned: true });
    state = reducePanel(state, { type: "resize", width: 299 });
    savePanelState("project-a", state);
    expect(window.localStorage.getItem(panelStorageKey("project-a"))).toBeTruthy();
    expect(loadPanelState("project-a")).toEqual(state);
    expect(loadPanelState("project-b")).toEqual(defaultPanelState());
    window.localStorage.setItem(panelStorageKey("broken"), "{oops");
    expect(loadPanelState("broken")).toEqual(defaultPanelState());
    window.localStorage.clear();
  });
});

describe("v6 contextual help coverage", () => {
  it("has help for every block type and every family in fa and en", () => {
    for (const messages of [en as unknown as Messages, fa as unknown as Messages]) {
      const categories = new Set<string>();
      for (const block of CORE_BLOCKS) {
        const help = explainBlock(block.type, messages);
        expect(help, `${messages.app.title}:${block.type}`).not.toBeNull();
        expect(help!.description.length).toBeGreaterThan(4);
        expect(
          help!.example.trim().length,
          `${messages.app.title}:${block.type}:example`,
        ).toBeGreaterThan(0);
        expect(help!.mistake.length).toBeGreaterThan(4);
        categories.add(block.category);
      }
      const categoryHelp = messages.learning.categoryHelp as unknown as Record<string, string>;
      for (const category of categories) {
        expect(categoryHelp[category], `${messages.app.title}:${category}`).toBeTruthy();
      }
    }
  });
});
