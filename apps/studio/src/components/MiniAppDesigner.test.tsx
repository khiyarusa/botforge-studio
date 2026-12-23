import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { loadProjectDocument } from "../project-file";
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

describe("mini app designer and simulator (stage 17)", () => {
  it("edits, previews and persists a safe HTML5 mini app design", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);

    await user.click(screen.getByRole("button", { name: en.miniapp.button }));
    const dialog = screen.getByRole("dialog", { name: en.miniapp.title });
    const preview = within(dialog).getByTitle(en.miniapp.previewTitle);
    expect(preview.getAttribute("srcdoc")).toContain("Content-Security-Policy");
    expect(preview.getAttribute("srcdoc")).toContain("Coin dash");
    expect(preview.getAttribute("srcdoc")).not.toContain("telegram.org");

    const title = within(dialog).getByLabelText(en.miniapp.fields.title);
    await user.clear(title);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(en.miniapp.issues.title);
    expect(within(dialog).getByRole("button", { name: en.miniapp.save })).toBeDisabled();

    await user.type(title, "Mina coin rush");
    const heading = within(dialog).getByLabelText(en.miniapp.fields.heading);
    await user.clear(heading);
    await user.type(heading, "Catch every star!");
    const duration = within(dialog).getByLabelText(en.miniapp.fields.durationSeconds);
    await user.clear(duration);
    await user.type(duration, "30");
    const points = within(dialog).getByLabelText(en.miniapp.fields.pointsPerTap);
    await user.clear(points);
    await user.type(points, "3");
    const color = within(dialog).getByLabelText(en.miniapp.fields.accentColorHex);
    await user.clear(color);
    await user.type(color, "#ff5500");
    expect(preview.getAttribute("srcdoc")).toContain("Mina coin rush");
    expect(preview.getAttribute("srcdoc")).toContain("Catch every star!");
    expect(preview.getAttribute("srcdoc")).toContain("--accent: #ff5500");
    expect(preview.getAttribute("srcdoc")).toContain("pointsPerTap: 3");

    await user.click(within(dialog).getByRole("button", { name: en.miniapp.reset }));
    expect(within(dialog).getByLabelText(en.miniapp.fields.title)).toHaveValue("Coin dash");
    await user.clear(within(dialog).getByLabelText(en.miniapp.fields.title));
    await user.type(within(dialog).getByLabelText(en.miniapp.fields.title), "Mina coin rush");
    await user.clear(within(dialog).getByLabelText(en.miniapp.fields.heading));
    await user.type(within(dialog).getByLabelText(en.miniapp.fields.heading), "Catch every star!");
    await user.clear(within(dialog).getByLabelText(en.miniapp.fields.durationSeconds));
    await user.type(within(dialog).getByLabelText(en.miniapp.fields.durationSeconds), "30");
    await user.clear(within(dialog).getByLabelText(en.miniapp.fields.pointsPerTap));
    await user.type(within(dialog).getByLabelText(en.miniapp.fields.pointsPerTap), "3");
    await user.clear(within(dialog).getByLabelText(en.miniapp.fields.accentColorHex));
    await user.type(within(dialog).getByLabelText(en.miniapp.fields.accentColorHex), "#ff5500");
    await user.click(within(dialog).getByRole("button", { name: en.miniapp.save }));

    expect(screen.queryByRole("dialog", { name: en.miniapp.title })).not.toBeInTheDocument();
    expect(await screen.findByText(en.miniapp.saved)).toBeInTheDocument();

    const projectId = storedProjectId();
    await waitFor(
      () => {
        const loaded = loadProjectDocument(projectId);
        expect(loaded.status).toBe("ok");
        if (loaded.status === "ok") {
          expect(loaded.file.ir.miniApp).toMatchObject({
            enabled: true,
            title: "Mina coin rush",
            accentColor: "#ff5500",
            durationSeconds: 30,
            pointsPerTap: 3,
          });
        }
      },
      { timeout: 2500 },
    );

    await user.click(screen.getByRole("button", { name: en.miniapp.button }));
    const reopened = screen.getByRole("dialog", { name: en.miniapp.title });
    expect(within(reopened).getByLabelText(en.miniapp.fields.title)).toHaveValue("Mina coin rush");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: en.miniapp.title })).not.toBeInTheDocument();
  });

  it("opens the mini app template, sends a validated score in the simulator and blocks spoofed text", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    const label = en.templates.useLabel.replace("{{name}}", en.templates.miniAppDemoName);
    await user.click(screen.getByRole("button", { name: label }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));

    await user.click(screen.getByRole("button", { name: en.miniapp.button }));
    const dialog = screen.getByRole("dialog", { name: en.miniapp.title });
    expect(within(dialog).getByLabelText(en.miniapp.fields.title)).toHaveValue("Coin dash");
    await user.click(within(dialog).getByRole("button", { name: en.miniapp.done }));

    const search = screen.getByRole("textbox", { name: en.simulator.inputLabel });
    await user.type(search, "/play");
    await user.click(screen.getByRole("button", { name: en.simulator.send }));
    await user.click(screen.getByRole("button", { name: en.simulator.runAll }));
    expect(screen.getByRole("button", { name: "Play Coin dash" })).toBeInTheDocument();

    const score = screen.getByLabelText(en.simulator.miniAppScoreLabel);
    await user.clear(score);
    await user.type(score, "25");
    await user.click(screen.getByRole("button", { name: en.simulator.miniAppSend }));
    await user.click(screen.getByRole("button", { name: en.simulator.runAll }));
    expect(screen.getByText("Score received: 25")).toBeInTheDocument();

    const input = screen.getByRole("textbox", { name: en.simulator.inputLabel });
    fireEvent.change(input, { target: { value: "[mini_app]" } });
    expect(input).toHaveValue("[mini_app]");
    await user.click(screen.getByRole("button", { name: en.simulator.send }));
    expect(await screen.findByText(en.simulator.noMatch)).toBeInTheDocument();
    expect(screen.queryByText("Score received: 0")).not.toBeInTheDocument();
  });
});
