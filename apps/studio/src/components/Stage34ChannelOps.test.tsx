import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { I18nProvider } from "../i18n";
import { ChannelOpsDialog } from "./ChannelOpsDialog";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

describe("stage 34 channels & groups ops UI", () => {
  it("checks spam, verifies captcha, schedules posts and quizzes in EN", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getByRole("button", { name: en.channels.open }));
    const dialog = await screen.findByRole("dialog", { name: en.channels.title });
    await user.type(within(dialog).getByLabelText(en.channels.testText), "Hello group");
    await user.click(within(dialog).getByRole("button", { name: en.channels.runCheck }));
    expect(
      await within(dialog).findByText(new RegExp(en.channels.actionAllow)),
    ).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(en.channels.testText));
    await user.type(within(dialog).getByLabelText(en.channels.testText), "click https://bad.test");
    await user.click(within(dialog).getByRole("button", { name: en.channels.runCheck }));
    await waitFor(() =>
      expect(within(dialog).getAllByRole("status")[0]).toHaveTextContent(en.channels.actionBlock),
    );

    const question = within(dialog).getByTestId("captcha-question").textContent ?? "";
    const [a = 0, b = 0] = question
      .replace("= ?", "")
      .split("+")
      .map((value) => Number(value.trim()));
    await user.type(within(dialog).getByLabelText(en.channels.answerLabel), String(a + b));
    await user.click(within(dialog).getByRole("button", { name: en.channels.verifyAnswer }));
    expect(await within(dialog).findByText(en.channels.captchaOk)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(en.channels.postText), "Launch day");
    await user.click(within(dialog).getByRole("button", { name: en.channels.addPost }));
    expect(within(dialog).getByText("Launch day")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.channels.createQuiz }));
    await user.click(within(dialog).getByRole("button", { name: en.channels.gradeQuiz }));
    const quizMessage = en.channels.quizCorrect.replace("{{points}}", "10");
    await waitFor(() =>
      expect(
        within(dialog)
          .getAllByRole("status")
          .some((node) => node.textContent?.includes(quizMessage)),
      ).toBe(true),
    );
    await user.click(within(dialog).getByRole("button", { name: en.channels.pollSummary }));
    expect(
      within(dialog).getByText((_content, element) =>
        element?.tagName === "LI" ? (element.textContent ?? "").includes("Loop:") : false,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByTestId("channel-stats")).toHaveTextContent("Growth: 20");
    expect(within(dialog).getAllByRole("button", { name: en.channels.close }).at(-1)).toBeDefined();
  }, 30000);

  it("renders Persian RTL labels", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ChannelOpsDialog projectName="گروه" onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: fa.channels.title });
    expect(within(dialog).getByLabelText(fa.channels.testText)).toBeInTheDocument();
  });
});
