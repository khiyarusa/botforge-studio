import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { HISTORY_STORAGE_PREFIX, loadHistory } from "../collab/history";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openBlankProject(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
  await user.click(screen.getByRole("button", { name: en.newProject.create }));
}

describe("AI copilot confirmation, history, diffs and comments (stage 16)", () => {
  it("suggests blocks offline but changes the canvas only after Apply, with backup restore", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    render(<App />);
    await openBlankProject(user);
    expect(screen.getByText("Blocks: 0")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.copilot.button }));
    const dialog = screen.getByRole("dialog", { name: en.copilot.title });
    expect(within(dialog).getByText(en.copilot.offlineNote)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(en.copilot.promptLabel), {
      target: { value: 'When /quiz send "Quiz time!" with buttons "Start" and "Help"' },
    });
    await user.click(within(dialog).getByRole("button", { name: en.copilot.suggest }));
    expect(await within(dialog).findByText(en.copilot.previewTitle)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Blocks: 0")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.copilot.apply }));
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());
    expect(screen.queryByRole("dialog", { name: en.copilot.title })).not.toBeInTheDocument();
    expect(await screen.findByText(en.copilot.applied)).toBeInTheDocument();

    const projects = JSON.parse(
      window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
    ) as Array<{ id: string }>;
    const history = loadHistory(projects[0]!.id);
    expect(history.some((item) => item.label === en.collab.copilotBackupLabel)).toBe(true);
    expect(
      JSON.parse(
        window.localStorage.getItem(`${HISTORY_STORAGE_PREFIX}${projects[0]!.id}`) ?? "[]",
      ),
    ).toHaveLength(history.length);

    await user.click(screen.getByRole("button", { name: en.collab.historyButton }));
    const historyDialog = screen.getByRole("dialog", { name: en.collab.historyTitle });
    expect(within(historyDialog).getByText(en.collab.tabHistory)).toBeInTheDocument();
    const versionButton = within(historyDialog).getByRole("button", {
      name: new RegExp(en.collab.copilotBackupLabel),
    });
    await user.click(versionButton);
    expect(within(historyDialog).getByText(en.collab.added)).toBeInTheDocument();
    await user.click(within(historyDialog).getByRole("button", { name: en.collab.restore }));
    expect(within(historyDialog).getByText(en.collab.restoreConfirm)).toBeInTheDocument();
    await user.click(within(historyDialog).getByRole("button", { name: en.collab.confirmRestore }));
    await waitFor(() => expect(screen.getByText("Blocks: 0")).toBeInTheDocument());
    expect(
      loadHistory(projects[0]!.id).some((item) => item.label === en.collab.beforeRestoreLabel),
    ).toBe(true);
  });

  it("adds, resolves and deletes block comments locally and shows offline keychain state", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    await user.click(screen.getByRole("button", { name: "Use Welcome bot" }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));

    await user.click(screen.getByRole("button", { name: en.copilot.button }));
    const copilot = screen.getByRole("dialog", { name: en.copilot.title });
    expect(within(copilot).getByText(en.copilot.keychainUnavailable)).toBeInTheDocument();
    await user.click(within(copilot).getByRole("button", { name: en.copilot.close }));

    await user.click(screen.getByRole("button", { name: en.collab.historyButton }));
    const dialog = screen.getByRole("dialog", { name: en.collab.historyTitle });
    await user.click(within(dialog).getByRole("tab", { name: en.collab.tabComments }));
    await user.type(within(dialog).getByLabelText(en.collab.commentAuthorLabel), "Mina");
    await user.type(
      within(dialog).getByLabelText(en.collab.commentTextLabel),
      "Maybe change this greeting",
    );
    await user.click(within(dialog).getByRole("button", { name: en.collab.addComment }));
    expect(await within(dialog).findByText("Maybe change this greeting")).toBeInTheDocument();
    expect(within(dialog).getByText(/Mina/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.collab.resolve }));
    expect(await within(dialog).findByText(new RegExp(en.collab.resolved))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.collab.delete }));
    expect(within(dialog).queryByText("Maybe change this greeting")).not.toBeInTheDocument();
    expect(window.localStorage.length).toBeGreaterThan(0);
  });
});
