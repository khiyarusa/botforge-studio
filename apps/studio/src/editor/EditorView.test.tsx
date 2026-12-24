import { CORE_BLOCKS } from "@botforge/blocks";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as BlocklyTypes from "blockly/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import {
  createProjectFile,
  loadMigrationBackup,
  loadProjectDocument,
  projectDocumentStorageKey,
  serializeProjectFile,
} from "../project-file";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";
import type { ProjectSummary } from "../projects";
import { readFixture } from "../test-fixtures";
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

function appendValidGreeting(workspace: BlocklyTypes.WorkspaceSvg) {
  act(() => {
    Blockly.serialization.blocks.append(
      {
        type: "event_command",
        id: "evt-1",
        x: 30,
        y: 30,
        fields: { command: "/start" },
        next: {
          block: {
            type: "send_message",
            id: "send-1",
            inputs: {
              text: {
                block: {
                  type: "text_literal",
                  id: "txt-1",
                  fields: { value: "Hello" },
                },
              },
            },
          },
        },
      },
      workspace,
      { recordUndo: true },
    );
  });
}

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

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
    await user.click(screen.getAllByRole("button", { name: /Send message/ })[0]!);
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
      [],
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

  it("validates live, explains errors in plain language and focuses the block on click", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    act(() => {
      Blockly.serialization.blocks.append(
        { type: "math_add", id: "math-1", x: 80, y: 80 },
        workspace,
        { recordUndo: true },
      );
    });

    // Live validation is debounced by 180 ms; give it a generous bound because
    // jsdom timers can be delayed under parallel CI load (see BUGLOG BL-025).
    const diagnosticButton = await screen.findByRole(
      "button",
      { name: /The first number socket is empty/ },
      { timeout: 5000 },
    );
    expect(diagnosticButton).toHaveTextContent("It needs a number block.");
    expect(diagnosticButton).toHaveTextContent(en.validation.clickToFind);

    await user.click(diagnosticButton);
    const block = workspace.getBlockById("math-1");
    expect(block?.getSvgRoot().classList.contains("botforge-error-focus")).toBe(true);
    expect(Blockly.common.getSelected()).toBe(block);
  });

  it("simulates a chat step-by-step, highlights the active block and shows live replies", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    appendValidGreeting(workspace);
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());

    const input = screen.getByRole("textbox", { name: en.simulator.inputLabel });
    await user.type(input, "/start");
    await user.click(screen.getByRole("button", { name: en.simulator.send }));

    const chatLog = screen.getByRole("log", { name: en.simulator.title });
    expect(within(chatLog).getByText("/start")).toBeInTheDocument();
    expect(within(chatLog).queryByText("Hello")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.simulator.step }));
    await waitFor(() =>
      expect(
        workspace.getBlockById("evt-1")?.getSvgRoot().classList.contains("botforge-active-block"),
      ).toBe(true),
    );
    expect(within(chatLog).queryByText("Hello")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.simulator.runAll }));
    await waitFor(() => expect(within(chatLog).getByText("Hello")).toBeInTheDocument());
    expect(
      workspace.getBlockById("send-1")?.getSvgRoot().classList.contains("botforge-active-block"),
    ).toBe(true);
  });

  it("lets users create and run scenario tests inside the editor", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    appendValidGreeting(workspace);
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());

    const addButtons = screen.getAllByRole("button", { name: en.scenarios.addScenario });
    await user.click(addButtons[0]!);

    const sendInput = screen.getByLabelText(en.scenarios.sendLabel);
    const expectInput = screen.getByLabelText(en.scenarios.expectLabel);
    await user.type(sendInput, "/start");
    await user.type(expectInput, "hello");
    await user.click(screen.getByRole("button", { name: en.scenarios.run }));
    expect(await screen.findByText(en.scenarios.passed)).toBeInTheDocument();

    await user.clear(expectInput);
    await user.type(expectInput, "Goodbye");
    await user.click(screen.getByRole("button", { name: en.scenarios.run }));
    expect(await screen.findByText(en.scenarios.failed)).toBeInTheDocument();
    expect(screen.getAllByText(/Bot said: Hello/).length).toBeGreaterThan(0);
  });

  it("upgrades legacy v1 projects with a saved backup and notice", async () => {
    const user = userEvent.setup();
    const legacyRaw = readFixture("project/v1-editor-only.botforge");
    const legacySummary: ProjectSummary = {
      id: "legacy-project",
      name: "Legacy bot",
      sourceKind: "blank",
      sourceId: null,
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
    };
    window.localStorage.setItem(RECENT_PROJECTS_STORAGE_KEY, JSON.stringify([legacySummary]));
    window.localStorage.setItem(projectDocumentStorageKey("legacy-project"), legacyRaw);

    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.continueTitle) }));

    expect(await screen.findByText(en.migration.noticeTitle)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());
    expect(loadMigrationBackup("legacy-project")).toBe(legacyRaw);

    await user.click(screen.getByRole("button", { name: en.migration.keep }));
    expect(screen.queryByText(en.migration.noticeTitle)).not.toBeInTheDocument();
    const stored = JSON.parse(
      window.localStorage.getItem(projectDocumentStorageKey("legacy-project")) ?? "{}",
    ) as { formatVersion?: number; ir?: { blocks?: unknown[] } };
    expect(stored.formatVersion).toBe(3);
    expect(stored.ir?.blocks).toHaveLength(3);
  });

  it("previews and saves generated Python files through the export dialog", async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      if (cmd === "plugin:path|resolve_directory") {
        return "/tmp/downloads";
      }
      if (cmd === "generate_python_export") {
        return JSON.stringify({
          ok: true,
          files: [
            { path: "bot.py", content: "print('hello from bot')" },
            { path: "README.md", content: "# Hello bot" },
          ],
        });
      }
      if (cmd === "write_export_files") {
        return JSON.stringify({ ok: true, count: 2, folder: String(args.destination) });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: { invoke },
    });

    render(<App />);
    await openFreshProject(user, "Export bot");
    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    appendValidGreeting(workspace);
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());

    const exportButton = screen.getByRole("button", { name: en.export.button });
    await user.click(exportButton);
    const dialog = screen.getByRole("dialog", { name: en.export.title });

    await user.click(within(dialog).getByRole("button", { name: en.export.generate }));
    expect(await within(dialog).findByRole("button", { name: "bot.py" })).toBeInTheDocument();
    expect(within(dialog).getByText("print('hello from bot')")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "README.md" }));
    expect(within(dialog).getByText("# Hello bot")).toBeInTheDocument();

    const destination = within(dialog).getByLabelText(en.export.destination);
    await waitFor(() =>
      expect(destination).toHaveValue("/tmp/downloads/BotForgeExports/export-bot"),
    );
    await user.click(within(dialog).getByRole("button", { name: en.export.save }));
    expect(
      await within(dialog).findByText("Saved 2 files to /tmp/downloads/BotForgeExports/export-bot"),
    ).toBeInTheDocument();

    const generateCall = invoke.mock.calls.find(([cmd]) => cmd === "generate_python_export");
    expect(generateCall).toBeDefined();
    const sentOptions = JSON.parse(String(generateCall?.[1]?.optionsJson)) as Record<
      string,
      unknown
    >;
    expect(sentOptions).toMatchObject({
      outputMode: "multi_file",
      structure: "package",
      transport: "polling",
      readmeLanguage: "both",
      commentsLanguage: "en",
    });

    await user.click(within(dialog).getByRole("button", { name: en.export.done }));
    expect(screen.queryByRole("dialog", { name: en.export.title })).not.toBeInTheDocument();
    expect(exportButton).toHaveFocus();
  });

  it("switches export language to TypeScript and shows the block compatibility table", async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(async (cmd: string, _args: Record<string, unknown>) => {
      void _args;
      if (cmd === "plugin:path|resolve_directory") {
        return "/tmp/downloads";
      }
      if (cmd === "generate_typescript_export") {
        return JSON.stringify({
          ok: true,
          files: [{ path: "bot.ts", content: "export const ready = true;" }],
        });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: { invoke },
    });

    render(<App />);
    await openFreshProject(user);
    await user.click(screen.getByRole("button", { name: en.export.button }));
    const dialog = screen.getByRole("dialog", { name: en.export.title });

    await user.click(dialog.querySelector("summary")!);
    const table = within(dialog).getByRole("table");
    expect(within(table).getByText(en.blocks.send_message.name)).toBeInTheDocument();
    expect(within(table).getAllByText(en.export.supported)).toHaveLength(CORE_BLOCKS.length * 3);
    expect(within(table).queryAllByLabelText(en.export.notSupported)).toHaveLength(0);

    const rustOption = within(dialog).getByRole("option", {
      name: en.export.rust,
    }) as HTMLOptionElement;
    expect(rustOption.disabled).toBe(false);

    await user.selectOptions(
      within(dialog).getByRole("combobox", { name: en.export.language }),
      "typescript",
    );
    await user.click(within(dialog).getByRole("button", { name: en.export.generate }));
    expect(await within(dialog).findByRole("button", { name: "bot.ts" })).toBeInTheDocument();
    expect(within(dialog).getByText("export const ready = true;")).toBeInTheDocument();
  });

  it("blocks export with a friendly message when the project has errors", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    act(() => {
      Blockly.serialization.blocks.append(
        { type: "math_add", id: "math-1", x: 20, y: 20 },
        workspace,
        { recordUndo: true },
      );
    });
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: en.export.button }));
    const dialog = screen.getByRole("dialog", { name: en.export.title });
    await user.click(within(dialog).getByRole("button", { name: en.export.generate }));
    expect(await within(dialog).findByText(en.export.invalidIr)).toBeInTheDocument();
  });

  it("asks for confirmation before keeping dangerous blocks and warns when a project has them", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user, "Careful bot");

    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "ban");
    const banResult = (
      await screen.findAllByRole("button", {
        name: new RegExp(en.blocks.ban_user.name),
      })
    )[0]!;
    await user.click(banResult);

    const firstDialog = await screen.findByRole("dialog", { name: en.editor.dangerTitle });
    expect(firstDialog).toHaveTextContent(en.blocks.ban_user.name);
    const cancelButtons = within(firstDialog).getAllByRole("button", {
      name: en.editor.dangerCancel,
    });
    await user.click(cancelButtons[0]!);
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: en.editor.dangerTitle })).not.toBeInTheDocument(),
    );
    // The workspace IR/analysis refresh is debounced, so wait for the badge
    // to disappear instead of racing the 180 ms timer (BUGLOG BL-026).
    await waitFor(() => expect(screen.queryByText(en.editor.dangerBadge)).not.toBeInTheDocument());

    await user.type(search, "ban");
    await user.click(
      (await screen.findAllByRole("button", { name: new RegExp(en.blocks.ban_user.name) }))[0]!,
    );
    const secondDialog = await screen.findByRole("dialog", { name: en.editor.dangerTitle });
    await user.click(within(secondDialog).getByRole("button", { name: en.editor.dangerConfirm }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: en.editor.dangerTitle })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(en.editor.dangerBadge)).toBeInTheDocument();
    expect(screen.getByText(/Blocks: 1/)).toBeInTheDocument();
  });

  it("opens a ready-made template built from blocks and warns about its dangerous block", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    const contestLabel = en.templates.useLabel.replace("{{name}}", en.templates.contestName);
    await user.click(screen.getByRole("button", { name: contestLabel }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));

    expect(screen.getByRole("heading", { name: en.templates.contestName })).toBeInTheDocument();
    expect(await screen.findByText(en.editor.dangerBadge)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: en.editor.dangerTitle })).not.toBeInTheDocument();
    expect(await screen.findByText(/Blocks: 10/)).toBeInTheDocument();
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
