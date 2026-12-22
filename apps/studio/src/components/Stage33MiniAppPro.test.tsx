import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { I18nProvider } from "../i18n";
import { MiniAppDialog } from "./MiniAppDialog";

describe("stage 33 Mini Apps pro UI", () => {
  it("switches theme and device previews with offline/auth/payment notes", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getAllByRole("button", { name: en.miniapp.button })[0]!);
    const dialog = await screen.findByRole("dialog", { name: en.miniapp.title });
    const frame = within(dialog).getByTitle(en.miniapp.previewTitle);
    expect(frame).toHaveAttribute("data-device", "phone");
    expect(frame).toHaveAttribute("data-theme", "classic");
    await user.click(within(dialog).getByRole("button", { name: en.miniapp.deviceTablet }));
    expect(frame).toHaveAttribute("data-device", "tablet");
    await user.selectOptions(within(dialog).getByLabelText(en.miniapp.themeLabel), "neon");
    expect(frame).toHaveAttribute("data-theme", "neon");
    expect(within(dialog).getByText(en.miniapp.offlineNote)).toBeInTheDocument();
    expect(within(dialog).getByText(en.miniapp.authNote)).toBeInTheDocument();
    expect(within(dialog).getByText(en.miniapp.paymentNote)).toBeInTheDocument();
  }, 30000);

  it("renders Persian RTL labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <MiniAppDialog onSave={() => undefined} onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: fa.miniapp.title });
    expect(
      within(dialog).getByRole("button", { name: fa.miniapp.deviceTablet }),
    ).toBeInTheDocument();
  });
});
