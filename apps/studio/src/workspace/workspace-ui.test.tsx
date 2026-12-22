import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

async function createProject(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
  const input = screen.getByLabelText(en.newProject.nameLabel);
  await user.clear(input);
  await user.type(input, name);
  await user.click(screen.getByRole("button", { name: en.newProject.create }));
  await screen.findByRole("heading", { name });
}

describe("stage 23 multi-project workspace UI", () => {
  it("opens project tabs, switches between them and closes the active tab", async () => {
    const user = userEvent.setup();
    render(<App />);
    await createProject(user, "Alpha bot");
    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await createProject(user, "Beta bot");

    const tabs = screen.getByRole("navigation", { name: en.tabs.label });
    expect(within(tabs).getByRole("button", { name: /^Alpha bot$/ })).toBeInTheDocument();
    expect(within(tabs).getByRole("button", { name: /^Beta bot$/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await user.click(within(tabs).getByRole("button", { name: /^Alpha bot$/ }));
    expect(await screen.findByRole("heading", { name: "Alpha bot" })).toBeInTheDocument();
    expect(within(tabs).getByRole("button", { name: /^Alpha bot$/ })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(within(tabs).getByRole("button", { name: "Close tab Alpha bot" }));
    expect(await screen.findByRole("heading", { name: "Beta bot" })).toBeInTheDocument();
    expect(within(tabs).queryByRole("button", { name: /Alpha bot/ })).not.toBeInTheDocument();
    await user.click(within(tabs).getByRole("button", { name: "Close tab Beta bot" }));
    expect(await screen.findByRole("heading", { name: en.app.homeTitle })).toBeInTheDocument();
  });

  it("saves a selected block stack to the shared library and inserts it in another project", async () => {
    const user = userEvent.setup();
    render(<App />);
    await createProject(user, "Source bot");
    await user.click(screen.getByRole("button", { name: en.editor.addStarter }));
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: en.libraries.button }));
    let dialog = await screen.findByRole("dialog", { name: en.libraries.title });
    const nameInput = within(dialog).getByLabelText(en.libraries.nameLabel);
    await user.clear(nameInput);
    await user.type(nameInput, "Start stack");
    await user.click(within(dialog).getByRole("button", { name: en.libraries.saveSelected }));
    expect(await within(dialog).findByText("Start stack")).toBeInTheDocument();
    expect(within(dialog).getByText("1 blocks")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.advanced.done }));

    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await createProject(user, "Target bot");
    expect(await screen.findByRole("heading", { name: en.editor.emptyTitle })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.libraries.button }));
    dialog = await screen.findByRole("dialog", { name: en.libraries.title });
    await user.click(within(dialog).getByRole("button", { name: "Insert Start stack" }));
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: en.editor.emptyTitle })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.libraries.button }));
    dialog = await screen.findByRole("dialog", { name: en.libraries.title });
    await user.click(within(dialog).getByRole("button", { name: "Delete Start stack" }));
    expect(await within(dialog).findByText(en.libraries.empty)).toBeInTheDocument();
  });
});
