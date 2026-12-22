import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { I18nProvider } from "../i18n";
import { FleetDialog } from "./FleetDialog";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

describe("stage 35 fleet UI", () => {
  it("manages bots, roles, cross-bot routes and white-label", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getByRole("button", { name: en.fleet.open }));
    const dialog = await screen.findByRole("dialog", { name: en.fleet.title });
    await user.selectOptions(within(dialog).getByLabelText(en.fleet.roleLabel), "viewer");
    expect(within(dialog).getByText(/— Edit blocks/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(en.fleet.nameLabel), "Alpha bot");
    await user.clear(within(dialog).getByLabelText(en.fleet.envLabel));
    await user.type(within(dialog).getByLabelText(en.fleet.envLabel), "ALPHA_TOKEN");
    await user.click(within(dialog).getByRole("button", { name: en.fleet.addBot }));
    await user.type(within(dialog).getByLabelText(en.fleet.nameLabel), "Beta bot");
    await user.clear(within(dialog).getByLabelText(en.fleet.envLabel));
    await user.type(within(dialog).getByLabelText(en.fleet.envLabel), "BETA_TOKEN");
    await user.click(within(dialog).getByRole("button", { name: en.fleet.addBot }));
    expect(within(dialog).getAllByText(/TOKEN/).length).toBeGreaterThan(0);
    const from = within(dialog).getByLabelText(en.fleet.fromLabel) as HTMLSelectElement;
    const to = within(dialog).getByLabelText(en.fleet.toLabel) as HTMLSelectElement;
    await user.selectOptions(from, from.options[0]!.value);
    await user.selectOptions(to, to.options[1]!.value);
    await user.click(within(dialog).getByRole("button", { name: en.fleet.addEvent }));
    await user.click(within(dialog).getByRole("button", { name: en.fleet.routeTest }));
    expect(await within(dialog).findByText(/Targets: /)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.fleet.saveBrand }));
    expect(await within(dialog).findByText(en.fleet.brandSaved)).toBeInTheDocument();
  }, 30000);

  it("renders Persian labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <FleetDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: fa.fleet.title });
    expect(within(dialog).getByLabelText(fa.fleet.roleLabel)).toBeInTheDocument();
  });
});
