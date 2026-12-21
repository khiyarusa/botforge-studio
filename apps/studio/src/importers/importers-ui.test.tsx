import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { RECENT_PROJECTS_STORAGE_KEY } from "../projects";

async function openImporter(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
  await user.click(screen.getByRole("button", { name: en.importers.open }));
  return screen.getByRole("dialog", { name: en.importers.title });
}

describe("stage 23 importer UI", () => {
  it("imports a BotFather command list into an editable project", async () => {
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openImporter(user);
    const textarea = within(dialog).getByLabelText(en.importers.botFatherLabel);
    fireEvent.change(textarea, {
      target: { value: "/start - Start the bot\nhelp - Show help" },
    });
    await user.click(within(dialog).getByRole("button", { name: en.importers.parseBotFather }));
    expect(within(dialog).getByText(en.importers.previewTitle)).toBeInTheDocument();
    expect(within(dialog).getByText("2 commands found")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.importers.openImported }));
    expect(
      await screen.findByRole("heading", { name: en.importers.botFatherDefaultName }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Blocks: 6/)).toBeInTheDocument();
    const projects = JSON.parse(
      window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
    ) as Array<{
      name: string;
    }>;
    expect(projects[0]?.name).toBe(en.importers.botFatherDefaultName);
  });

  it("previews a best-effort aiogram import with warnings and clear errors", async () => {
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openImporter(user);
    await user.click(within(dialog).getByRole("tab", { name: en.importers.tabAiogram }));
    const nameInput = within(dialog).getByLabelText(en.importers.projectNameLabel);
    await user.clear(nameInput);
    await user.type(nameInput, "Python bot");
    fireEvent.change(within(dialog).getByLabelText(en.importers.aiogramLabel), {
      target: {
        value:
          '@dp.message(CommandStart())\nasync def start(message):\n    await message.answer("Hello from Python")',
      },
    });
    await user.click(within(dialog).getByRole("button", { name: en.importers.parseAiogram }));
    expect(within(dialog).getByText(en.importers.bestEffort)).toBeInTheDocument();
    expect(within(dialog).getByText("1 handlers found")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.importers.openImported }));
    expect(await screen.findByRole("heading", { name: "Python bot" })).toBeInTheDocument();

    // Broken input stays inside the dialog with a plain error, never crashing.
    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    const secondDialog = await openImporter(user);
    await user.click(within(secondDialog).getByRole("tab", { name: en.importers.tabAiogram }));
    await user.click(within(secondDialog).getByRole("button", { name: en.importers.parseAiogram }));
    expect(await within(secondDialog).findByRole("alert")).toHaveTextContent(
      en.importers.errors["no-handlers"],
    );
  });

  it("scans a template zip in the browser and opens a safe template", async () => {
    const { zipSync, strToU8 } = await import("fflate");
    const welcome = (await import("../../../../fixtures/templates/welcome.json")).default;
    const pkg = {
      format: "botforge.template.v1",
      id: "zip-welcome",
      name: "Zip welcome",
      description: "Safe template from zip",
      author: "Tester",
      version: "1.0.0",
      license: "MIT",
      tags: ["zip"],
      ir: welcome,
    };
    const bytes = zipSync({
      "welcome.template.json": new Uint8Array(Array.from(strToU8(JSON.stringify(pkg)))),
    });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openImporter(user);
    await user.click(within(dialog).getByRole("tab", { name: en.importers.tabZip }));
    const file = new File([bytes], "pack.zip", { type: "application/zip" });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
    const input = within(dialog).getByLabelText(en.importers.zipLabel);
    fireEvent.change(input, { target: { files: [file] } });
    await user.click(within(dialog).getByRole("button", { name: en.importers.parseZip }));
    expect(await within(dialog).findByText("Zip welcome")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.importers.useTemplate }));
    expect(await screen.findByRole("heading", { name: "Zip welcome" })).toBeInTheDocument();
  });
});
