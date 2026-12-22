import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { AiMemoryDialog } from "./AiMemoryDialog";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

describe("stage 31 AI memory designer", () => {
  it("validates keys and adds remember/recall blocks", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <AiMemoryDialog
          projectName="Helper bot"
          usedKeys={["city"]}
          onAdd={onAdd}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.aiMemory.title });
    expect(within(dialog).getByText("city")).toBeInTheDocument();
    const key = within(dialog).getByLabelText(en.aiMemory.keyLabel);
    await user.clear(key);
    await user.type(key, "bad key!");
    await user.click(within(dialog).getByRole("button", { name: en.aiMemory.addRemember }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(en.aiMemory.invalidKey);
    expect(onAdd).not.toHaveBeenCalled();

    await user.clear(key);
    await user.type(key, "Favorite");
    const fallback = within(dialog).getByLabelText(en.aiMemory.fallbackLabel);
    await user.clear(fallback);
    await user.type(fallback, "tea");
    await user.click(within(dialog).getByRole("button", { name: en.aiMemory.addRecall }));
    expect(onAdd).toHaveBeenCalledWith("memory_recall", "favorite", "tea");
    expect(within(dialog).getByRole("status")).toHaveTextContent("favorite");
  });

  it("renders Persian RTL labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <AiMemoryDialog
          projectName="ربات"
          usedKeys={[]}
          onAdd={() => undefined}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: fa.aiMemory.title });
    expect(within(dialog).getByLabelText(fa.aiMemory.keyLabel)).toBeInTheDocument();
    expect(within(dialog).getByText(fa.aiMemory.usedEmpty)).toBeInTheDocument();
  });

  it("opens from the editor toolbar and adds memory blocks to the workspace", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getByRole("button", { name: en.aiMemory.open }));
    const dialog = await screen.findByRole("dialog", { name: en.aiMemory.title });
    const key = within(dialog).getByLabelText(en.aiMemory.keyLabel);
    await user.clear(key);
    await user.type(key, "name");
    await user.click(within(dialog).getByRole("button", { name: en.aiMemory.addRemember }));
    expect(within(dialog).getByRole("status")).toHaveTextContent("name");
    await user.click(within(dialog).getByRole("button", { name: en.aiMemory.addRecall }));
    expect(within(dialog).getByRole("status")).toHaveTextContent(en.blocks.memory_recall.name);
    await user.click(within(dialog).getAllByRole("button", { name: en.aiMemory.close }).at(-1)!);
    expect(screen.getByText(/Blocks: 3/)).toBeInTheDocument();
  }, 30000);
});
