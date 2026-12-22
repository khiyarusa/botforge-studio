import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { loadProjectDocument, projectDocumentStorageKey } from "../project-file";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";
import { PLUGINS_STORAGE_KEY } from "./registry";

afterEach(() => {
  window.localStorage.clear();
});

describe("pack manager UI (stage 14)", () => {
  it("installs the example plugin, shows its block in search and expands it into a project", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const advanced = screen.getByRole("dialog", { name: en.advanced.title });
    await user.click(within(advanced).getByRole("button", { name: en.packs.open }));
    const packs = screen.getByRole("dialog", { name: en.packs.title });
    for (const pack of [
      en.packs.builtinTitle,
      "Discord pack",
      "Automation & API pack",
      "2D game pack",
    ]) {
      expect(within(packs).getByText(pack)).toBeInTheDocument();
    }
    await user.click(within(packs).getByRole("button", { name: en.packs.loadExample }));
    expect(
      (within(packs).getByLabelText(en.packs.installLabel) as HTMLTextAreaElement).value,
    ).toContain("botforge.plugin.v1");
    await user.click(within(packs).getByRole("button", { name: en.packs.install }));
    expect(
      await within(packs).findByRole("group", { name: en.packs.permissionPromptTitle }),
    ).toBeInTheDocument();
    const confirm = within(packs).getByRole("button", { name: en.packs.confirmInstall });
    expect(confirm).toBeDisabled();
    await user.click(within(packs).getByLabelText(en.community.trustUnsignedCheckbox));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    expect(await within(packs).findByText("Warm welcome pack")).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(PLUGINS_STORAGE_KEY) ?? "[]") as Array<{
      id: string;
    }>;
    expect(stored[0]?.id).toBe("com.example.warm-welcome");
    await user.click(within(packs).getByRole("button", { name: en.packs.done }));
    expect(screen.queryByRole("dialog", { name: en.packs.title })).not.toBeInTheDocument();
    await user.click(within(advanced).getByRole("button", { name: en.advanced.done }));

    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "warm welcome");
    const results = await screen.findByRole("list", { name: en.editor.searchResults });
    await user.click(within(results).getAllByRole("button")[0]!);
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());

    const projects = JSON.parse(
      window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
    ) as Array<{ id: string }>;
    await waitFor(() => {
      const doc = loadProjectDocument(projects[0]!.id);
      expect(doc.status).toBe("ok");
      if (doc.status === "ok") {
        const workspace = doc.file.editor.workspace as {
          blocks?: { blocks?: Array<{ type: string }> };
        };
        expect(workspace.blocks?.blocks?.map((block) => block.type)).toContain(
          "plugin_warm_welcome",
        );
      }
    });
    expect(window.localStorage.getItem(projectDocumentStorageKey(projects[0]!.id))).toBeTruthy();
  });

  it("shows plain errors for broken plugin files without crashing the app", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const advanced = screen.getByRole("dialog", { name: en.advanced.title });
    await user.click(within(advanced).getByRole("button", { name: en.packs.open }));
    const packs = screen.getByRole("dialog", { name: en.packs.title });
    await user.type(within(packs).getByLabelText(en.packs.installLabel), "{{ not json");
    await user.click(within(packs).getByRole("button", { name: en.packs.install }));
    expect(await within(packs).findByText(en.packs.errorsTitle)).toBeInTheDocument();

    await user.clear(within(packs).getByLabelText(en.packs.installLabel));
    await user.type(
      within(packs).getByLabelText(en.packs.installLabel),
      '{{"format":"botforge.plugin.v1","id":"com.bad.plugin"}}',
    );
    await user.click(within(packs).getByRole("button", { name: en.packs.install }));
    expect(await within(packs).findByText(en.packs.errorsTitle)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: en.packs.title })).toBeInTheDocument();
  });
});
