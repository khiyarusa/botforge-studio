import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as BlocklyTypes from "blockly/core";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import { Blockly } from "../editor/blockly-runtime";
import en from "../locales/en.json";
import { ONBOARDING_STORAGE_KEY, loadOnboardingProgress } from "./onboarding";

async function startTour(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.firstTenTitle) }));
  await screen.findByRole("heading", { name: en.onboarding.title });
}

describe("first 10 minutes onboarding flow", () => {
  it("walks a beginner from template to rename, safe break, fix, simulate and export", async () => {
    const user = userEvent.setup();
    render(<App />);

    await startTour(user);
    expect(screen.getByText(en.onboarding.stepName.template)).toBeInTheDocument();
    expect(screen.getByText(en.onboarding.safeNote)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Blocks: 9/)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: new RegExp(en.onboarding.next) }));
    expect(screen.getByText(en.onboarding.stepName.rename)).toBeInTheDocument();
    const nameInput = screen.getByLabelText(en.onboarding.renameLabel);
    await user.clear(nameInput);
    await user.type(nameInput, "My tiny bot");
    await user.click(screen.getByRole("button", { name: en.onboarding.renameButton }));
    expect(await screen.findByRole("heading", { name: "My tiny bot" })).toBeInTheDocument();
    expect(screen.getByText(en.onboarding.stepName.break)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.onboarding.breakButton }));
    expect(await screen.findByText(en.onboarding.stepName.fix)).toBeInTheDocument();
    const diagnostic = await screen.findByRole("button", {
      name: /field is empty/i,
    });
    expect(diagnostic).toBeInTheDocument();
    await waitFor(() => {
      const bubble = document.querySelector(".mascot-bubble");
      expect(bubble).not.toBeNull();
      expect(bubble).toHaveTextContent(/field is empty/i);
      expect(bubble).toHaveTextContent(en.hints.fixIt);
    });

    await user.click(screen.getByRole("button", { name: en.onboarding.fixButton }));
    expect(await screen.findByText(en.onboarding.stepName.simulate)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /field is empty/i })).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText(en.validation.allGood).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: en.onboarding.simulateButton }));
    expect(await screen.findByText(en.onboarding.stepName.export)).toBeInTheDocument();
    const chatLog = screen.getByRole("log", { name: en.simulator.title });
    expect(await within(chatLog).findByText("Welcome! Pick an option.")).toBeInTheDocument();
    expect(within(chatLog).getByText("/start")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.onboarding.exportButton }));
    expect(await screen.findByRole("dialog", { name: en.export.title })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: en.onboarding.title })).not.toBeInTheDocument();
    expect(loadOnboardingProgress()).toMatchObject({ completed: true, active: false });
    expect(window.localStorage.getItem(ONBOARDING_STORAGE_KEY)).toContain('"completed":true');
  });

  it("is skippable, resumable after reload and keeps the saved step", async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await startTour(user);
    await user.click(screen.getByRole("button", { name: new RegExp(en.onboarding.next) }));
    expect(screen.getByText(en.onboarding.stepName.rename)).toBeInTheDocument();
    expect(loadOnboardingProgress().step).toBe(1);
    first.unmount();

    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    const resumeCard = screen.getByRole("button", { name: new RegExp(en.cards.firstTenTitle) });
    expect(resumeCard).toHaveTextContent("Continue your tour");
    expect(resumeCard).toHaveTextContent("step 2 of 6");
    await user.click(resumeCard);
    expect(await screen.findByText(en.onboarding.stepName.rename)).toBeInTheDocument();
    expect(screen.getByLabelText(en.onboarding.renameLabel)).toHaveValue(en.onboarding.projectName);

    await user.click(screen.getByRole("button", { name: en.onboarding.skip }));
    expect(screen.queryByRole("heading", { name: en.onboarding.title })).not.toBeInTheDocument();
    expect(loadOnboardingProgress()).toMatchObject({ skipped: true, active: false });
  });

  it("searches existing canvas blocks and jumps to them", async () => {
    const user = userEvent.setup();
    render(<App />);
    await startTour(user);
    await waitFor(() => expect(screen.getByText(/Blocks: 9/)).toBeInTheDocument());

    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "option");
    const existingGroup = await screen.findByRole("list", { name: en.editor.existingBlocks });
    const jumpButton = within(existingGroup).getByRole("button");
    expect(jumpButton).toHaveTextContent(en.editor.jumpToBlock);
    await user.click(jumpButton);

    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    const selected = Blockly.common.getSelected() as { id?: string } | null;
    expect(selected?.id).toBe("txt-menu");
    expect(
      workspace.getBlockById("txt-menu")?.getSvgRoot().classList.contains("botforge-error-focus"),
    ).toBe(true);
    expect(search).toHaveValue("");
  });
});
