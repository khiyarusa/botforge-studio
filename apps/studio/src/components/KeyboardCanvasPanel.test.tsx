import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CORE_BLOCKS } from "@botforge/blocks";
import type * as BlocklyTypes from "blockly/core";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { Blockly, setBlocklyLocale } from "../editor/blockly-runtime";
import {
  buildBotForgeTheme,
  buildToolbox,
  registerBotForgeBlocks,
  setBlocklyBlockMessages,
} from "../editor/blockly-setup";
import { KeyboardCanvasPanel } from "./KeyboardCanvasPanel";

function createWorkspace() {
  setBlocklyBlockMessages(en as Messages);
  setBlocklyLocale("en");
  registerBotForgeBlocks();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const workspace = Blockly.inject(host, {
    toolbox: buildToolbox(en as Messages),
    renderer: "zelos",
    theme: buildBotForgeTheme({ theme: "light", highContrast: false, font: "auto" }, "en"),
    sounds: false,
    zoom: { controls: false, wheel: true, startScale: 0.85, maxScale: 1.5, minScale: 0.35 },
  });
  return { host, workspace };
}

describe("stage 27 keyboard canvas panel", () => {
  it("adds blocks, edits fields, connects blocks and announces changes", async () => {
    const { host, workspace } = createWorkspace();
    const user = userEvent.setup();
    const announce = vi.fn();
    const onSelect = vi.fn();
    try {
      render(
        <I18nProvider locale="en" persianNumerals={false}>
          <KeyboardCanvasPanel
            workspace={workspace as BlocklyTypes.WorkspaceSvg}
            definitions={CORE_BLOCKS}
            onAnnounce={announce}
            onSelectBlock={onSelect}
            onClose={() => undefined}
          />
        </I18nProvider>,
      );
      const panel = screen.getByTestId("keyboard-canvas");
      await user.click(
        within(panel).getByRole("button", { name: en.accessibility.addBlockButton }),
      );
      expect(announce).toHaveBeenLastCalledWith(
        expect.stringContaining(en.blocks.event_command.name),
      );
      const blocks = within(panel).getAllByRole("button", { pressed: true });
      expect(blocks.length).toBeGreaterThanOrEqual(1);

      const command = within(panel).getByLabelText("command value");
      await user.clear(command);
      await user.type(command, "/start");
      await user.click(within(panel).getByRole("button", { name: en.accessibility.applyField }));
      expect(announce).toHaveBeenLastCalledWith(en.accessibility.fieldApplied);

      const addSelect = within(panel).getByLabelText(en.accessibility.addBlockLabel);
      await user.selectOptions(addSelect, "send_message");
      await user.click(
        within(panel).getByRole("button", { name: en.accessibility.addBlockButton }),
      );
      expect(announce).toHaveBeenLastCalledWith(
        expect.stringContaining(en.blocks.send_message.name),
      );

      // select the first block (event_command) then connect to send_message
      const blockButtons = within(panel).getAllByRole("button", { pressed: false });
      const eventButton = blockButtons.find((button) =>
        button.textContent?.includes(en.blocks.event_command.name),
      );
      expect(eventButton).toBeDefined();
      await user.click(eventButton!);
      const target = within(panel).getByLabelText(en.accessibility.connectLabel);
      const sendOption = Array.from((target as HTMLSelectElement).options).find((option) =>
        option.textContent?.includes(en.blocks.send_message.name),
      );
      expect(sendOption).toBeDefined();
      await user.selectOptions(target, sendOption!.value);
      await user.click(within(panel).getByRole("button", { name: en.accessibility.connectButton }));
      expect(announce).toHaveBeenLastCalledWith(
        expect.stringContaining(en.blocks.send_message.name),
      );
      expect(within(panel).getByRole("status")).toHaveTextContent(en.blocks.send_message.name);

      await user.click(within(panel).getByRole("button", { name: en.accessibility.deleteButton }));
      expect(announce).toHaveBeenLastCalledWith(
        expect.stringContaining(en.blocks.event_command.name),
      );
    } finally {
      workspace.dispose();
      host.remove();
    }
  });

  it("renders Persian labels and RTL-safe controls", () => {
    const { host, workspace } = createWorkspace();
    try {
      render(
        <I18nProvider locale="fa" persianNumerals={false}>
          <KeyboardCanvasPanel
            workspace={workspace as BlocklyTypes.WorkspaceSvg}
            definitions={CORE_BLOCKS}
            onClose={() => undefined}
          />
        </I18nProvider>,
      );
      const panel = screen.getByTestId("keyboard-canvas");
      expect(
        within(panel).getByRole("heading", { name: fa.accessibility.title }),
      ).toBeInTheDocument();
      expect(
        within(panel).getByRole("button", { name: fa.accessibility.addBlockButton }),
      ).toBeInTheDocument();
      expect(within(panel).getByRole("status")).toHaveTextContent(fa.accessibility.shortcutHint);
    } finally {
      workspace.dispose();
      host.remove();
    }
  });
});
