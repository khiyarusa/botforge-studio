import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import signedTemplateRaw from "../../../../fixtures/community/signed-template.json?raw";
import examplePluginV2Raw from "../../../../fixtures/packs/example-plugin-v2.json?raw";
import { App } from "../App";
import en from "../locales/en.json";
import { templateIr } from "../templates";
import {
  COMMUNITY_ITEMS_KEY,
  createTemplatePackage,
  serializeTemplatePackage,
  type TemplatePackage,
} from "./model";
import { PLUGINS_STORAGE_KEY } from "../packs/registry";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

async function openCommunity(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
  await user.click(screen.getByRole("button", { name: en.templates.communityButton }));
}

function unsignedPackage(): TemplatePackage {
  const result = createTemplatePackage(templateIr("welcome")!, {
    id: "unsigned-safe",
    name: "Unsigned safe",
    description: "A clean unsigned template from the community",
    author: "Mina",
    version: "1.0.0",
    license: "MIT",
    tags: ["community"],
  });
  if (!result.package) throw new Error("package failed");
  return result.package;
}

describe("stage 28 community trust UI", () => {
  it("shows signature, scan and permissions before using an official template", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openCommunity(user);
    expect(
      await screen.findByRole("heading", { name: en.community.featuredTitle }),
    ).toBeInTheDocument();

    const useButton = screen.getByRole("button", {
      name: en.community.useTemplateLabel.replace("{{name}}", en.community.curatedWelcomeName),
    });
    await user.click(useButton);
    let trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(trust).toHaveTextContent(en.community.scanClean);
    expect(trust).toHaveTextContent(en.community.signatureOfficial);
    expect(trust).toHaveTextContent(en.community.permissionMessages);
    expect(within(trust).queryByLabelText(en.community.trustUnsignedCheckbox)).toBeNull();
    await user.click(within(trust).getByRole("button", { name: en.community.trustCancel }));
    expect(screen.queryByRole("dialog", { name: en.community.trustTitle })).toBeNull();

    await user.click(useButton);
    trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    await user.click(within(trust).getByRole("button", { name: en.community.trustConfirmUse }));
    expect(
      screen.getByRole("heading", { name: en.community.curatedWelcomeName }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Blocks: 9/)).toBeInTheDocument();
  });

  it("verifies a signed template import without a trust checkbox", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openCommunity(user);
    fireEvent.change(screen.getByLabelText(en.community.importLabel), {
      target: { value: signedTemplateRaw },
    });
    await user.click(screen.getByRole("button", { name: en.community.scanImport }));
    const trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(trust).toHaveTextContent(
      en.community.signatureValid.replace("{{keyId}}", "botforge-community"),
    );
    expect(trust).toHaveTextContent(en.community.permissionMessages);
    expect(within(trust).queryByLabelText(en.community.trustUnsignedCheckbox)).toBeNull();
    const confirm = within(trust).getByRole("button", { name: en.community.trustConfirmImport });
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    expect(
      await screen.findByRole("heading", { name: "Signed welcome starter" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: en.community.useTemplateLabel.replace("{{name}}", "Signed welcome starter"),
      }),
    );
    const useTrust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(useTrust).toHaveTextContent(
      en.community.signatureValid.replace("{{keyId}}", "botforge-community"),
    );
    await user.click(within(useTrust).getByRole("button", { name: en.community.trustConfirmUse }));
    expect(
      await screen.findByRole("heading", { name: "Signed welcome starter" }),
    ).toBeInTheDocument();
  });

  it("blocks silent unsigned import, enforces trust, posts rate-limited reviews", async () => {
    const user = userEvent.setup();
    const pkg = unsignedPackage();
    render(<App />);
    await openCommunity(user);
    fireEvent.change(screen.getByLabelText(en.community.importLabel), {
      target: { value: serializeTemplatePackage(pkg) },
    });
    await user.click(screen.getByRole("button", { name: en.community.scanImport }));
    const trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(trust).toHaveTextContent(en.community.signatureUnsigned);
    const confirm = within(trust).getByRole("button", { name: en.community.trustConfirmImport });
    expect(confirm).toBeDisabled();
    await user.click(within(trust).getByLabelText(en.community.trustUnsignedCheckbox));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    expect(await screen.findByRole("heading", { name: "Unsigned safe" })).toBeInTheDocument();

    const itemSelect = screen.getByLabelText(en.community.reviewItemLabel);
    await user.selectOptions(itemSelect, pkg.id);
    await user.type(screen.getByLabelText(en.community.reviewAuthor), "Mina");
    await user.type(screen.getByLabelText(en.community.reviewText), "Very nice template");
    await user.click(screen.getByRole("button", { name: en.community.reviewSubmit }));
    expect(await screen.findByText(en.community.reviewSubmitted)).toBeInTheDocument();
    expect(screen.getByText("Very nice template")).toBeInTheDocument();
    expect(window.localStorage.getItem("botforge.community.reviews.v1")).toContain(
      "Very nice template",
    );

    await user.type(screen.getByLabelText(en.community.reviewAuthor), "Mina");
    await user.type(screen.getByLabelText(en.community.reviewText), "Second review today");
    await user.click(screen.getByRole("button", { name: en.community.reviewSubmit }));
    expect(await screen.findByText(en.community.reviewErrors["rate-limited"])).toBeInTheDocument();
  });

  it("reports an item, resolves it through the moderation queue and blocks it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openCommunity(user);
    const reportButtons = screen.getAllByRole("button", { name: en.community.reportButton });
    await user.click(reportButtons[0]!);
    expect(screen.getByRole("heading", { name: en.community.reportTitle })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(en.community.reportReason), "stolen");
    await user.type(screen.getByLabelText(en.community.reportDetail), "Copied from a friend");
    await user.click(screen.getByRole("button", { name: en.community.reportSubmit }));
    expect(await screen.findByText(en.community.reported)).toBeInTheDocument();

    const queue = document.querySelector(".community-moderation-queue") as HTMLElement;
    expect(
      within(queue).getByText(new RegExp(en.community.reportReasonStolen)),
    ).toBeInTheDocument();
    await user.click(within(queue).getByRole("button", { name: en.community.moderationBlock }));
    expect(
      await screen.findByText(
        en.community.moderationResolved.replace("{{status}}", en.community.moderationStatusBlocked),
      ),
    ).toBeInTheDocument();
    expect(within(queue).getByText(en.community.reportQueueEmpty)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: en.community.curatedWelcomeName }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem("botforge.community.blocked.v1")).toContain(
      "community-welcome",
    );
  });

  it("picks a license, credits remix lineage and exports a GitHub showcase bundle", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:showcase");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    render(<App />);
    await openCommunity(user);
    await user.click(
      screen.getByRole("button", {
        name: en.community.useTemplateLabel.replace("{{name}}", en.community.curatedWelcomeName),
      }),
    );
    const trust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    await user.click(within(trust).getByRole("button", { name: en.community.trustConfirmUse }));
    await screen.findByText(/Blocks: 9/);
    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await openCommunity(user);

    await user.selectOptions(screen.getByLabelText(en.community.licenseLabel), "CC-BY-4.0");
    await user.type(screen.getByLabelText(en.community.authorLabel), "Mina");
    await user.type(screen.getByLabelText(en.community.descriptionLabel), "My welcome remix");
    await user.click(screen.getByRole("button", { name: en.community.prepare }));
    expect(await screen.findByText(en.community.shareReady)).toBeInTheDocument();
    const preview = screen.getByLabelText(en.community.sharePreviewLabel) as HTMLTextAreaElement;
    expect(preview.value).toContain('"license": "CC-BY-4.0"');
    expect(preview.value).toContain('"parentId": "community-welcome"');
    expect(
      screen.getByText(new RegExp(en.community.lineageCredit.split("{{credit}}")[0]!)),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.community.exportGitHub }));
    expect(createObjectURL).toHaveBeenCalled();
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining("https://github.com/khiyarusa/botforge-studio/issues/new"),
      "_blank",
      "noopener,noreferrer",
    );
    expect(await screen.findByText(en.community.githubExported)).toBeInTheDocument();

    const publish = screen.getByRole("button", { name: en.community.publish });
    expect(publish).toBeDisabled();
    await user.click(screen.getByLabelText(en.community.publishTrustCheckbox));
    expect(publish).toBeEnabled();
    await user.click(publish);
    expect(await screen.findByText(en.community.published)).toBeInTheDocument();
    expect(window.localStorage.getItem(COMMUNITY_ITEMS_KEY)).toContain(
      '"parentId":"community-welcome"',
    );
  });

  it("verifies a shared signed plugin and discloses permissions before install", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openCommunity(user);
    fireEvent.change(screen.getByLabelText(en.community.importLabel), {
      target: { value: examplePluginV2Raw },
    });
    await user.click(screen.getByRole("button", { name: en.community.scanImport }));
    const importTrust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(importTrust).toHaveTextContent(
      en.community.signatureValid.replace("{{keyId}}", "botforge-sample"),
    );
    expect(importTrust).toHaveTextContent(en.community.permissionNetwork);
    await user.click(
      within(importTrust).getByRole("button", { name: en.community.trustConfirmImport }),
    );
    const installButtons = await screen.findAllByRole("button", {
      name: en.community.installPlugin,
    });
    await user.click(installButtons.at(-1)!);
    const installTrust = await screen.findByRole("dialog", { name: en.community.trustTitle });
    expect(installTrust).toHaveTextContent(en.community.permissionNetwork);
    await user.click(
      within(installTrust).getByRole("button", { name: en.community.trustConfirmInstall }),
    );
    expect(await screen.findByText(en.community.pluginInstalled)).toBeInTheDocument();
    await waitFor(() =>
      expect(window.localStorage.getItem(PLUGINS_STORAGE_KEY)).toContain("com.example.party-sdk"),
    );
  });
});
