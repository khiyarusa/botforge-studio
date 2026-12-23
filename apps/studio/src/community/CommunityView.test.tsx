import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { templateIr } from "../templates";
import {
  COMMUNITY_ITEMS_KEY,
  COMMUNITY_RATINGS_KEY,
  createTemplatePackage,
  serializeTemplatePackage,
  slugId,
} from "./model";

afterEach(() => {
  window.localStorage.clear();
});

async function openCommunity(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
  await user.click(screen.getByRole("button", { name: en.templates.communityButton }));
}

describe("community gallery UI (stage 15)", () => {
  it("shows curated templates, rates them and uses one as a real project", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await openCommunity(user);
    expect(await screen.findByRole("heading", { name: en.community.title })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: en.community.curatedWelcomeName }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: en.community.showcase1Title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: en.community.challengeTitle })).toBeInTheDocument();

    const star = screen.getByRole("button", {
      name: en.community.rateLabel
        .replace("{{name}}", en.community.curatedWelcomeName)
        .replace("{{stars}}", "5"),
    });
    await user.click(star);
    expect(star).toHaveAttribute("aria-pressed", "true");
    const stored = JSON.parse(window.localStorage.getItem(COMMUNITY_RATINGS_KEY) ?? "{}") as Record<
      string,
      { mine?: number }
    >;
    expect(stored["community-welcome"]?.mine).toBe(5);

    await user.click(
      screen.getByRole("button", {
        name: en.community.useTemplateLabel.replace("{{name}}", en.community.curatedWelcomeName),
      }),
    );
    const trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(trust).toHaveTextContent(en.community.scanClean);
    expect(trust).toHaveTextContent(en.community.signatureOfficial);
    expect(trust).toHaveTextContent(en.community.permissionMessages);
    await user.click(within(trust).getByRole("button", { name: en.community.trustConfirmUse }));
    expect(
      screen.getByRole("heading", { name: en.community.curatedWelcomeName }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Blocks: 9/)).toBeInTheDocument();
    unmount();
  });

  it("rejects a malicious template before adding or publishing it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openCommunity(user);
    const malicious = {
      format: "botforge.template.v1",
      id: "evil-template",
      name: "Evil template",
      description: "Looks nice but hides a key",
      author: "Mallory",
      version: "1.0.0",
      license: "MIT",
      tags: [],
      ir: {
        irVersion: 5,
        projectId: "evil",
        name: "Evil",
        blocks: [
          { id: "e", type: "event_command", fields: { command: "/start" }, next: "s" },
          { id: "s", type: "send_message", inputs: { text: "t" } },
          { id: "t", type: "text_literal", fields: { value: "token=supersecret123" } },
        ],
      },
    };
    fireEvent.change(screen.getByLabelText(en.community.importLabel), {
      target: { value: JSON.stringify(malicious) },
    });
    await user.click(screen.getByRole("button", { name: en.community.scanImport }));
    expect(await screen.findByText(en.community.importBlocked)).toBeInTheDocument();
    expect(screen.getByText(en.community.errorCodes.secret)).toBeInTheDocument();
    expect(window.localStorage.getItem(COMMUNITY_ITEMS_KEY)).toBeNull();
  });

  it("scans, publishes and imports safe templates through the local gallery", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    await user.click(screen.getByRole("button", { name: "Use Welcome bot" }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await openCommunity(user);

    fireEvent.change(screen.getByLabelText(en.community.authorLabel), {
      target: { value: "Mina" },
    });
    fireEvent.change(screen.getByLabelText(en.community.descriptionLabel), {
      target: { value: "My shared welcome" },
    });
    await user.click(screen.getByRole("button", { name: en.community.prepare }));
    expect(await screen.findByText(en.community.shareReady)).toBeInTheDocument();
    await user.click(screen.getByLabelText(en.community.publishTrustCheckbox));
    await user.click(screen.getByRole("button", { name: en.community.publish }));
    expect(await screen.findByText(en.community.published)).toBeInTheDocument();
    expect(screen.getByText("My shared welcome")).toBeInTheDocument();
    expect(window.localStorage.getItem(COMMUNITY_ITEMS_KEY)).toContain("Welcome bot");

    const pkg = createTemplatePackage(templateIr("welcome")!, {
      id: slugId("Imported safe"),
      name: "Imported safe",
      description: "A clean imported template",
      author: "Ali",
      version: "1.0.0",
      license: "MIT",
      tags: ["community"],
    }).package!;
    fireEvent.change(screen.getByLabelText(en.community.importLabel), {
      target: { value: serializeTemplatePackage(pkg) },
    });
    await user.click(screen.getByRole("button", { name: en.community.scanImport }));
    const importTrust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    await user.click(within(importTrust).getByLabelText(en.community.trustUnsignedCheckbox));
    await user.click(
      within(importTrust).getByRole("button", { name: en.community.trustConfirmImport }),
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Imported safe" })).toBeInTheDocument(),
    );
    expect(screen.getAllByText(en.community.localBadge).length).toBeGreaterThanOrEqual(2);
  }, 30000);
});
