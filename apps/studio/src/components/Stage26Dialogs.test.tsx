import { webcrypto } from "node:crypto";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));

import { createProjectFile, saveProjectDocument } from "../project-file";
import { saveProjects, type ProjectSummary } from "../projects";
import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { BackupCenterDialog } from "./BackupCenterDialog";
import { BotProfilesDialog } from "./BotProfilesDialog";
import { AnalyticsDashboardDialog } from "./AnalyticsDashboardDialog";

beforeAll(() => {
  if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
  }
});

beforeEach(() => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  window.localStorage.clear();
  mocks.invoke.mockReset();
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

function seedProject(): ProjectSummary {
  const now = "2026-12-21T10:00:00.000Z";
  const summary: ProjectSummary = {
    id: "p-ui",
    name: "UI bot",
    sourceKind: "blank",
    sourceId: null,
    createdAt: now,
    updatedAt: now,
  };
  saveProjects([summary]);
  saveProjectDocument(
    createProjectFile(
      summary,
      {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: "event_command",
              id: "evt",
              fields: { command: "/start" },
              next: {
                block: {
                  type: "send_message",
                  id: "send",
                  inputs: {
                    text: { block: { type: "text_literal", id: "txt", fields: { value: "Hi" } } },
                  },
                },
              },
            },
          ],
        },
      },
      [],
      now,
    ),
  );
  return summary;
}

describe("stage 26 backup center UI", () => {
  it("creates encrypted project backups, runs drill and scheduled backup", async () => {
    seedProject();
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <BackupCenterDialog onClose={() => undefined} onRestored={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.backup.title });
    await user.click(within(dialog).getByRole("button", { name: en.backup.createProjects }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      en.backup.errors.passphrase_required,
    );
    await user.type(within(dialog).getByLabelText(en.backup.passphrase), "pass-1234");
    await user.click(within(dialog).getByRole("button", { name: en.backup.createProjects }));
    expect(await within(dialog).findByText(en.backup.projectsCreated)).toBeInTheDocument();
    const textarea = within(dialog).getByLabelText(en.backup.projectsJson);
    expect((textarea as HTMLTextAreaElement).value).toContain('"encrypted": true');
    await user.click(within(dialog).getByRole("button", { name: en.backup.runDrill }));
    expect(await within(dialog).findByText(/Restore drill passed/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.backup.runScheduled }));
    expect(await within(dialog).findByText(/Scheduled backup stored/)).toBeInTheDocument();
    expect(window.localStorage.getItem("pass-1234")).toBeNull();
  });

  it("renders Persian RTL labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <BackupCenterDialog onClose={() => undefined} onRestored={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("dialog", { name: fa.backup.title })).toBeInTheDocument();
  });
});

describe("stage 26 bot profiles UI", () => {
  it("manages profiles and saves secrets only through keychain", async () => {
    (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    mocks.invoke.mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <BotProfilesDialog
          project={{ id: "project-1", name: "Shop bot" }}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.botProfiles.title });
    await user.click(within(dialog).getByRole("button", { name: en.botProfiles.addProfile }));
    const nameInput = within(dialog).getByLabelText(en.botProfiles.name);
    await user.clear(nameInput);
    await user.type(nameInput, "Sales");
    const envInput = within(dialog).getByLabelText(en.botProfiles.tokenEnv);
    await user.clear(envInput);
    await user.type(envInput, "SALES_BOT_TOKEN");
    await user.type(
      within(dialog).getByLabelText(en.botProfiles.webhookUrl),
      "https://sales.example.com/telegram",
    );
    const secretInput = within(dialog).getByLabelText(en.botProfiles.secret);
    await user.type(secretInput, "123456:TOP_SECRET");
    await user.click(within(dialog).getByRole("button", { name: en.botProfiles.saveSecret }));
    expect(await within(dialog).findByText(en.botProfiles.secretSaved)).toBeInTheDocument();
    expect(mocks.invoke).toHaveBeenCalledWith("bot_secret_save", {
      projectId: "project-1",
      profileId: expect.stringMatching(/^bot-/),
      secret: "123456:TOP_SECRET",
    });
    const stored = window.localStorage.getItem("botforge.bot-profiles.v1") ?? "";
    expect(stored).toContain("Sales");
    expect(stored).not.toContain("TOP_SECRET");
    expect(stored).not.toContain("SALES_BOT_TOKEN=");
    await user.click(within(dialog).getByRole("button", { name: en.botProfiles.deleteSecret }));
    expect(await within(dialog).findByText(en.botProfiles.secretDeleted)).toBeInTheDocument();
  });
});

describe("stage 26 analytics dashboard UI", () => {
  it("renders DAU, events, funnel drop-off and error rate from backup JSON", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <AnalyticsDashboardDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.analytics.title });
    await user.click(within(dialog).getByRole("button", { name: en.analytics.loadSample }));
    expect(within(dialog).getByTestId("analytics-dau")).toHaveTextContent("3");
    expect(within(dialog).getByTestId("analytics-error-rate")).toHaveTextContent("5%");
    expect(within(dialog).getByText("order_paid")).toBeInTheDocument();
    expect(within(dialog).getByText(/3\. pay/)).toBeInTheDocument();
    const input = within(dialog).getByLabelText(en.analytics.pasteBackup);
    await user.clear(input);
    await user.type(input, "nope");
    await user.click(within(dialog).getByRole("button", { name: en.analytics.analyze }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(en.analytics.invalidJson);
  });

  it("renders Persian RTL labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <AnalyticsDashboardDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("dialog", { name: fa.analytics.title })).toBeInTheDocument();
  });
});
