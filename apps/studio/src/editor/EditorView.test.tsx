import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as BlocklyTypes from "blockly/core";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { createProjectFile, loadProjectDocument, serializeProjectFile } from "../project-file";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";
import type { ProjectSummary } from "../projects";
import { Blockly } from "./blockly-runtime";
import { addBlockAtViewportCenter } from "./workspace-actions";

async function openFreshProject(user: ReturnType<typeof userEvent.setup>, name?: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
  if (name) {
    const input = screen.getByLabelText(en.newProject.nameLabel);
    await user.clear(input);
    await user.type(input, name);
  }
  await user.click(screen.getByRole("button", { name: en.newProject.create }));
}

function storedProjectId(): string {
  const projects = JSON.parse(
    window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
  ) as Array<{ id: string }>;
  const id = projects[0]?.id;
  if (!id) {
    throw new Error("No stored project");
  }
  return id;
}

describe("block editor (stage 02)", () => {
  it("adds blocks from search, autosaves work and restores it after reopening", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await openFreshProject(user, "Autosave bot");

    expect(screen.getByRole("heading", { name: "Autosave bot" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: en.editor.emptyTitle })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.editor.addStarter }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: en.editor.emptyTitle })).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Blocks: 1")).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "send");
    await user.click(screen.getByRole("button", { name: /Send message/ }));
    await waitFor(() => expect(screen.getByText("Blocks: 2")).toBeInTheDocument());

    const projectId = storedProjectId();
    await waitFor(
      () => {
        const loaded = loadProjectDocument(projectId);
        expect(loaded.status).toBe("ok");
        if (loaded.status === "ok") {
          const state = loaded.file.editor.workspace as {
            blocks?: { blocks?: Array<{ type: string }> };
          };
          expect(state.blocks?.blocks?.map((block) => block.type)).toEqual([
            "event_command",
            "send_message",
          ]);
        }
      },
      { timeout: 2500 },
    );

    unmount();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.continueTitle) }));
    await waitFor(() => expect(screen.getByText("Blocks: 2")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Autosave bot" })).toBeInTheDocument();
  });

  it("keeps power tools and the minimap behind the advanced toggle", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    expect(screen.queryByRole("button", { name: en.editor.duplicate })).not.toBeInTheDocument();
    expect(document.querySelector(".blockly-minimap")).toBeNull();

    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(en.advanced.showEditorTools) }),
    );
    await user.click(within(dialog).getByRole("button", { name: en.advanced.done }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: en.editor.duplicate })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: en.editor.groupCollapse })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.editor.expandSelected })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.editor.tidyUp })).toBeInTheDocument();
    expect(document.querySelector(".blockly-minimap")).not.toBeNull();
  });

  it("imports .botforge files and explains broken files in plain language", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const input = screen.getByLabelText(en.editor.openFile) as HTMLInputElement;
    const brokenFile = new File(["{ not json"], "broken.botforge", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [brokenFile] } });
    expect(await screen.findByText(en.editor.projectErrors["invalid-json"])).toBeInTheDocument();

    const now = "2026-12-20T11:00:00.000Z";
    const summary: ProjectSummary = {
      id: "imported-bot",
      name: "Imported bot",
      sourceKind: "blank",
      sourceId: null,
      createdAt: now,
      updatedAt: now,
    };
    const importedFile = createProjectFile(
      summary,
      {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: "event_command",
              id: "imported-block",
              x: 30,
              y: 40,
              fields: { command: "/hello" },
            },
          ],
        },
      },
      now,
    );
    const goodFile = new File([serializeProjectFile(importedFile)], "imported.botforge", {
      type: "application/json",
    });

    fireEvent.change(input, { target: { files: [goodFile] } });

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Imported bot" })).toBeInTheDocument(),
    );
    expect(await screen.findByText("Blocks: 1")).toBeInTheDocument();
  });

  it("flushes pending edits when the page hides before the autosave delay", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user, "Recovery bot");

    await user.click(screen.getByRole("button", { name: en.editor.addStarter }));
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());

    window.dispatchEvent(new Event("pagehide"));

    const loaded = loadProjectDocument(storedProjectId());
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      const state = loaded.file.editor.workspace as {
        blocks?: { blocks?: Array<{ type: string }> };
      };
      expect(state.blocks?.blocks?.map((block) => block.type)).toEqual(["event_command"]);
    }
  });

  it("shows a plain-language explanation when a wrong connection is attempted", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    const textBlock = addBlockAtViewportCenter(workspace, "text_literal");
    const mathBlock = addBlockAtViewportCenter(workspace, "math_add");
    const wanted = mathBlock.getInput("a")?.connection;
    const offered = textBlock.outputConnection;
    if (!wanted || !offered) {
      throw new Error("Expected typed connections");
    }
    workspace.connectionChecker.canConnect(offered, wanted, true, 28);
    act(() => {
      workspace.fireChangeListener(new Blockly.Events.BlockDrag(textBlock, false, [textBlock]));
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(en.editor.connectionErrorTitle);
    expect(alert).toHaveTextContent("number");
    expect(alert).toHaveTextContent("text");

    await user.click(within(alert).getByRole("button", { name: en.editor.dismiss }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders the editor in Persian RTL with Persian numerals", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));
    await user.click(screen.getByRole("button", { name: new RegExp(fa.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: fa.newProject.create }));

    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("heading", { name: fa.newProject.defaultName })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: fa.editor.emptyTitle })).toBeInTheDocument();
  });
});
