import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";

const TOKEN = "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef";

async function openFreshProject(user: ReturnType<typeof userEvent.setup>, name?: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
  if (name) {
    const input = screen.getByLabelText(en.newProject.nameLabel);
    await user.clear(input);
    await user.type(input, name);
  }
  await user.click(screen.getByRole("button", { name: en.newProject.create }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("deploy wizard and live checks (stage 18)", () => {
  it("publishes a deployment bundle, validates token/webhook/health and never stores the token", async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      if (cmd === "plugin:path|resolve_directory") {
        return "/tmp/downloads";
      }
      if (cmd === "generate_deploy_bundle") {
        return JSON.stringify({
          ok: true,
          files: [
            { path: "DEPLOY.md", content: "# Deploy guide" },
            { path: "deploy/manifest.json", content: '{"healthPath":"/health"}' },
            { path: "bot.py", content: "print('bot')" },
          ],
        });
      }
      if (cmd === "write_export_files") {
        return JSON.stringify({ ok: true, count: 3, folder: String(args.destination) });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: { invoke },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      if (url.includes("/getMe")) {
        return json({ ok: true, result: { id: 1, username: "demo_bot", first_name: "Demo" } });
      }
      if (url.includes("/getWebhookInfo")) {
        return json({
          ok: true,
          result: { url: "https://bot.example.com/telegram", pending_update_count: 1 },
        });
      }
      if (url === "https://bot.example.com/health") {
        return json({ ok: true, service: "botforge-bot", uptimeSeconds: 9 });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await openFreshProject(user, "Deploy bot");
    await user.click(screen.getByRole("button", { name: en.deploy.button }));
    const dialog = screen.getByRole("dialog", { name: en.deploy.title });

    await user.click(within(dialog).getByRole("radio", { name: en.deploy.targets.paas }));
    await user.selectOptions(within(dialog).getByLabelText(en.deploy.providerLabel), "fly");
    await user.selectOptions(within(dialog).getByLabelText(en.deploy.languageLabel), "rust");
    await user.selectOptions(within(dialog).getByLabelText(en.deploy.transportLabel), "webhook");
    const domain = within(dialog).getByLabelText(en.deploy.domainLabel);
    await user.type(domain, "https://bot.example.com");
    const token = within(dialog).getByLabelText(en.deploy.tokenLabel);
    await user.type(token, TOKEN);

    await user.click(within(dialog).getByRole("button", { name: en.deploy.checkToken }));
    expect(
      await within(dialog).findByText(
        en.deploy.tokenOk.replace("{{username}}", "demo_bot").replace("{{name}}", "Demo"),
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.deploy.checkWebhook }));
    expect(
      await within(dialog).findByText(
        en.deploy.webhookOk
          .replace("{{url}}", "https://bot.example.com/telegram")
          .replace("{{pending}}", "1"),
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.deploy.generate }));
    expect(await within(dialog).findByRole("button", { name: "DEPLOY.md" })).toBeInTheDocument();
    expect(within(dialog).getByText("# Deploy guide")).toBeInTheDocument();
    const generateCall = invoke.mock.calls.find(([cmd]) => cmd === "generate_deploy_bundle");
    expect(generateCall?.[1]?.language).toBe("rust");
    expect(JSON.parse(String(generateCall?.[1]?.deployJson))).toMatchObject({
      target: "paas",
      provider: "fly",
      domain: "https://bot.example.com",
    });
    expect(JSON.parse(String(generateCall?.[1]?.optionsJson))).toMatchObject({
      transport: "webhook",
      outputMode: "multi_file",
    });

    const destination = within(dialog).getByLabelText(en.deploy.saveLabel);
    await waitFor(() =>
      expect(destination).toHaveValue("/tmp/downloads/BotForgeExports/deploy-bot"),
    );
    await user.click(within(dialog).getByRole("button", { name: en.deploy.publish }));
    expect(
      await within(dialog).findByText(
        en.deploy.saved
          .replace("{{count}}", "3")
          .replace("{{folder}}", "/tmp/downloads/BotForgeExports/deploy-bot"),
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.deploy.checkHealth }));
    expect(
      await within(dialog).findByText(
        en.deploy.healthOk.replace("{{service}}", "botforge-bot").replace("{{seconds}}", "9"),
      ),
    ).toBeInTheDocument();

    expect(JSON.stringify(window.localStorage)).not.toContain(TOKEN);
    expect(document.body.textContent ?? "").toContain("demo_bot");

    await user.click(within(dialog).getByRole("button", { name: en.deploy.close }));
    expect(screen.queryByRole("dialog", { name: en.deploy.title })).not.toBeInTheDocument();
  });

  it("shows validation issues for invalid deploy settings", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openFreshProject(user);
    await user.click(screen.getByRole("button", { name: en.deploy.button }));
    const dialog = screen.getByRole("dialog", { name: en.deploy.title });
    const domain = within(dialog).getByLabelText(en.deploy.domainLabel);
    await user.type(domain, "http://insecure.example.com");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(en.deploy.issues.domain);
    expect(within(dialog).getByRole("button", { name: en.deploy.generate })).toBeDisabled();
  });
});
