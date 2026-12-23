import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StateMachineDesigner } from "../components/StateMachineDesigner";
import { ValidationToolboxDialog } from "../components/ValidationToolboxDialog";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { I18nProvider } from "../i18n";
import { validateIr } from "../ir/validate";
import type { ProjectIr } from "../ir/types";
import { demoStateMachine, type StateMachineDefinition } from "./model";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

function StateMachineHarness({ onApply }: { onApply: (ir: ProjectIr) => void }) {
  const [machine, setMachine] = useState<StateMachineDefinition>(() => demoStateMachine());
  return (
    <I18nProvider locale="en" persianNumerals={false}>
      <StateMachineDesigner
        project={{ id: "sm-ui", name: "Welcome flow" }}
        machine={machine}
        onChange={setMachine}
        onApply={onApply}
        onClose={() => undefined}
      />
    </I18nProvider>
  );
}

describe("stage 24 state machine designer UI", () => {
  it("renders the visual diagram, edits states and compiles valid blocks", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<StateMachineHarness onApply={onApply} />);

    const dialog = screen.getByRole("dialog", { name: en.stateMachine.title });
    expect(
      within(dialog).getByRole("img", { name: en.stateMachine.diagramLabel }),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByText("Menu").length).toBeGreaterThan(0);

    await user.click(within(dialog).getByRole("button", { name: en.stateMachine.addState }));
    expect(within(dialog).getByDisplayValue("State 4")).toBeInTheDocument();

    const nameInput = within(dialog).getByDisplayValue("State 4");
    await user.clear(nameInput);
    await user.type(nameInput, "Checkout");
    expect(within(dialog).getByDisplayValue("Checkout")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: en.stateMachine.apply }));
    expect(onApply).toHaveBeenCalledTimes(1);
    const compiled = onApply.mock.calls[0]?.[0] as ProjectIr;
    expect(validateIr(compiled).valid).toBe(true);
    expect(await within(dialog).findByText(en.stateMachine.applied)).toBeInTheDocument();
  });

  it("works in Persian RTL locale", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <StateMachineDesigner
          project={{ id: "sm-fa", name: "خوش‌آمد" }}
          machine={demoStateMachine()}
          onChange={() => undefined}
          onApply={() => undefined}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("dialog", { name: fa.stateMachine.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: fa.stateMachine.apply })).toBeInTheDocument();
  });
});

describe("stage 24 validation toolbox UI", () => {
  it("shows live regex, sanitizer and mask examples", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ValidationToolboxDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.validationTools.title });
    expect(within(dialog).getByTestId("regex-live-result")).toHaveTextContent(
      en.validationTools.match,
    );

    const regexInput = within(dialog).getByLabelText(en.validationTools.sampleLabel);
    await user.clear(regexInput);
    await user.type(regexInput, "abc");
    expect(within(dialog).getByTestId("regex-live-result")).toHaveTextContent(
      en.validationTools.noMatch,
    );

    const sanitizeInput = within(dialog).getByLabelText(en.validationTools.inputLabel, {
      selector: "#vt-sanitize-sample",
    });
    await user.clear(sanitizeInput);
    await user.type(sanitizeInput, "<i>Hello</i>");
    expect(within(dialog).getByTestId("sanitize-live-result")).toHaveTextContent("Hello");

    const maskInput = within(dialog).getByLabelText(en.validationTools.inputLabel, {
      selector: "#vt-mask-sample",
    });
    await user.clear(maskInput);
    await user.type(maskInput, "mina@example.com");
    expect(within(dialog).getByTestId("mask-live-result")).toHaveTextContent("m***@example.com");
  });

  it("works in Persian RTL locale", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ValidationToolboxDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("dialog", { name: fa.validationTools.title })).toBeInTheDocument();
    expect(screen.getByLabelText(fa.validationTools.sampleLabel)).toBeInTheDocument();
  });
});
