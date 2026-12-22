import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { SETTINGS_STORAGE_KEY } from "../settings";
import { PLUGINS_STORAGE_KEY } from "./registry";
import fa from "../locales/fa.json";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

async function openPacks(user: ReturnType<typeof userEvent.setup>, locale: "en" | "fa" = "en") {
  const messages = locale === "en" ? en : fa;
  await user.click(screen.getByRole("button", { name: messages.app.advanced }));
  const advanced = screen.getByRole("dialog", { name: messages.advanced.title });
  await user.click(within(advanced).getByRole("button", { name: messages.packs.open }));
  const packs = await screen.findByRole("dialog", { name: messages.packs.title });
  return { advanced, packs };
}

describe("plugin SDK v2 UI: permission prompt, signature, themes and tutorial packs", () => {
  it("prompts for permissions, installs the signed v2 sample, applies its theme and shows its tutorial pack", async () => {
    const user = userEvent.setup();
    render(<App />);
    const { advanced, packs } = await openPacks(user);

    await user.click(within(packs).getByRole("button", { name: en.packs.loadExampleV2 }));
    const textarea = within(packs).getByLabelText(en.packs.installLabel) as HTMLTextAreaElement;
    expect(textarea.value).toContain("botforge.plugin.v2");
    expect(textarea.value).toContain('"signature"');

    await user.click(within(packs).getByRole("button", { name: en.packs.install }));
    const prompt = await within(packs).findByRole("group", {
      name: en.packs.permissionPromptTitle,
    });
    expect(prompt).toHaveTextContent(en.packs.permissionNetwork);
    expect(prompt).toHaveTextContent(
      en.packs.signatureValid.replace("{{keyId}}", "botforge-sample"),
    );
    expect(window.localStorage.getItem(PLUGINS_STORAGE_KEY)).toBeNull();

    await user.click(within(prompt).getByRole("button", { name: en.packs.cancelInstall }));
    expect(window.localStorage.getItem(PLUGINS_STORAGE_KEY)).toBeNull();

    await user.click(within(packs).getByRole("button", { name: en.packs.install }));
    const promptAgain = await within(packs).findByRole("group", {
      name: en.packs.permissionPromptTitle,
    });
    await user.click(within(promptAgain).getByRole("button", { name: en.packs.confirmInstall }));
    expect(await within(packs).findByText("Party SDK sample")).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(PLUGINS_STORAGE_KEY) ?? "[]") as Array<{
      id: string;
      themes?: unknown[];
      tutorials?: unknown[];
    }>;
    expect(stored[0]).toMatchObject({ id: "com.example.party-sdk" });
    expect(stored[0]?.themes).toHaveLength(1);
    expect(stored[0]?.tutorials).toHaveLength(1);

    await user.click(within(packs).getByRole("button", { name: en.packs.done }));
    const themeSelect = within(advanced).getByLabelText(en.advanced.pluginTheme);
    await user.selectOptions(themeSelect, "sunset");
    expect(document.documentElement.dataset.pluginTheme).toBe("sunset");
    expect(document.documentElement.style.getPropertyValue("--color-bg")).toBe("#FFF4E8");
    expect(document.documentElement.style.getPropertyValue("--color-primary")).toBe("#5B3FD6");
    const settings = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}") as {
      pluginTheme?: string;
    };
    expect(settings.pluginTheme).toBe("sunset");

    await user.click(within(advanced).getByRole("button", { name: en.advanced.done }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
    expect(
      await screen.findByRole("heading", { name: en.tutorials.communityPacksTitle }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Party API greeter" })).toBeInTheDocument();
    expect(screen.getByText("Meet the plugin blocks")).toBeInTheDocument();
    expect(screen.getByText("Try the SDK blocks")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open tutorial pack: Party API greeter" }));
    expect(await screen.findByRole("heading", { name: "Party API greeter" })).toBeInTheDocument();
  });

  it("rejects tampered signatures and shows Persian permission prompts", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));
    const { packs } = await openPacks(user, "fa");
    expect(within(packs).getByLabelText(fa.packs.installLabel)).toBeInTheDocument();
    await user.click(within(packs).getByRole("button", { name: fa.packs.loadExampleV2 }));
    const textarea = within(packs).getByLabelText(fa.packs.installLabel) as HTMLTextAreaElement;
    const tampered = textarea.value.replace(
      "Third-party-style SDK v2 sample",
      "Tampered SDK v2 sample",
    );
    fireEvent.change(textarea, { target: { value: tampered } });
    await user.click(within(packs).getByRole("button", { name: fa.packs.install }));
    expect(await within(packs).findByText(fa.packs.signatureInvalid)).toBeInTheDocument();
    expect(window.localStorage.getItem(PLUGINS_STORAGE_KEY)).toBeNull();

    fireEvent.change(textarea, {
      target: {
        value: (await import("../../../../fixtures/packs/example-plugin-v2.json?raw")).default,
      },
    });
    await user.click(within(packs).getByRole("button", { name: fa.packs.install }));
    const prompt = await within(packs).findByRole("group", {
      name: fa.packs.permissionPromptTitle,
    });
    expect(prompt).toHaveTextContent(fa.packs.permissionNetwork);
    expect(prompt).toHaveTextContent(
      fa.packs.signatureValid.replace("{{keyId}}", "botforge-sample"),
    );
  });
});
