import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { loadProjectDocument, projectDocumentStorageKey } from "../project-file";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";

async function openFreshProject(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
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

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("database designer UI (stage 08)", () => {
  it("builds tables, relations, sample data, migrations, backup and delete warning", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    await user.click(screen.getByRole("button", { name: en.editor.databaseButton }));
    const dialog = screen.getByRole("dialog", { name: en.database.title });
    expect(within(dialog).getByText(en.database.noTables)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.database.addTable }));
    await user.click(within(dialog).getByRole("button", { name: en.database.addTable }));
    const nameInputs = within(dialog).getAllByLabelText(en.database.tableName);
    await user.clear(nameInputs[0]!);
    await user.type(nameInputs[0]!, "players");
    await user.clear(nameInputs[1]!);
    await user.type(nameInputs[1]!, "matches");

    const players = within(dialog).getByRole("article", { name: "players" });
    await user.click(within(players).getByRole("button", { name: en.database.addColumn }));
    expect(within(players).getAllByLabelText(en.database.columnName)).toHaveLength(3);

    await user.click(within(dialog).getByRole("button", { name: en.database.apply }));
    expect(await within(dialog).findByText(en.database.applied)).toBeInTheDocument();
    expect(within(dialog).getByText(new RegExp(en.database.schemaVersion))).toHaveTextContent("1");

    await user.click(within(dialog).getByRole("button", { name: en.database.addOneToMany }));
    expect(within(dialog).getByText(`${en.database.oneToMany}`)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.database.addManyToMany }));
    expect(within(dialog).getByRole("article", { name: "players_matches" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.database.apply }));
    expect(await within(dialog).findByText(en.database.applied)).toBeInTheDocument();
    expect(within(dialog).getByText(new RegExp(en.database.schemaVersion))).toHaveTextContent("2");

    await user.click(within(dialog).getByRole("button", { name: en.database.backup }));
    expect(await within(dialog).findByText(en.database.backupSaved)).toBeInTheDocument();

    const sampleBlock = within(dialog)
      .getByText("players", { selector: "strong" })
      .closest(".sample-table-block")!;
    await user.click(
      within(sampleBlock as HTMLElement).getByRole("button", { name: en.database.addSampleRow }),
    );
    const sampleInputs = within(sampleBlock as HTMLElement).getAllByRole("textbox");
    await user.type(sampleInputs[0]!, "p1");
    await user.type(sampleInputs[1]!, "Mina");
    await user.click(within(dialog).getByRole("button", { name: en.database.apply }));

    const projectId = storedProjectId();
    await waitFor(() => {
      const document = loadProjectDocument(projectId);
      expect(document.status).toBe("ok");
      if (document.status === "ok") {
        expect(document.file.formatVersion).toBe(3);
        expect(document.file.ir.database?.tables.map((table) => table.name)).toEqual(
          expect.arrayContaining(["players", "matches", "players_matches"]),
        );
        expect(document.file.ir.database?.sampleData.players?.[0]?.name).toBe("Mina");
        expect(document.file.ir.database?.migrations.length).toBeGreaterThanOrEqual(2);
      }
    });

    await user.click(within(dialog).getByRole("button", { name: en.database.addTable }));
    await user.click(within(dialog).getByRole("button", { name: en.database.restore }));
    expect(await within(dialog).findByText(en.database.restored)).toBeInTheDocument();
    expect(within(dialog).queryByRole("article", { name: "table_3" })).not.toBeInTheDocument();

    const removeButtons = within(dialog).getAllByRole("button", { name: en.database.removeTable });
    await user.click(removeButtons[0]!);
    const warning = await screen.findByRole("alertdialog", {
      name: en.database.deleteWarningTitle,
    });
    expect(warning).toHaveTextContent("players");
    await user.click(within(warning).getByRole("button", { name: en.database.cancel }));
    expect(within(dialog).getByRole("article", { name: "players" })).toBeInTheDocument();

    await user.click(within(dialog).getAllByRole("button", { name: en.database.removeTable })[0]!);
    const confirmWarning = await screen.findByRole("alertdialog", {
      name: en.database.deleteWarningTitle,
    });
    await user.click(
      within(confirmWarning).getByRole("button", { name: en.database.deleteConfirm }),
    );
    await user.click(within(dialog).getByRole("button", { name: en.database.apply }));
    expect(await within(dialog).findByText(en.database.applied)).toBeInTheDocument();
    expect(within(dialog).queryByRole("article", { name: "players" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(projectDocumentStorageKey(projectId))).toBeTruthy();
  });

  it("opens the score game template with its database, sample rows and migrations", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    const label = en.templates.useLabel.replace("{{name}}", en.templates.scoreName);
    await user.click(screen.getByRole("button", { name: label }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));

    await user.click(screen.getByRole("button", { name: en.editor.databaseButton }));
    const dialog = screen.getByRole("dialog", { name: en.database.title });
    expect(within(dialog).getByRole("article", { name: "players" })).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue("Mina")).toBeInTheDocument();
    expect(within(dialog).getByText(/v2 · Add player note column/)).toBeInTheDocument();
    expect(within(dialog).getByText(/add players\.note/)).toBeInTheDocument();
    expect(within(dialog).queryByText(en.database.noTables)).not.toBeInTheDocument();
  });
});
