import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { I18nProvider } from "../i18n";
import { loadCommerceStore, saveCommerceStore, COMMERCE_STORAGE_KEY } from "../commerce/model";
import { ShopBuilderDialog } from "./ShopBuilderDialog";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

describe("stage 32 shop builder UI", () => {
  it("builds a catalogue, applies a coupon, creates an exact invoice and marks it paid", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await user.click(screen.getByRole("button", { name: en.commerce.open }));
    const dialog = await screen.findByRole("dialog", { name: en.commerce.title });

    await user.type(within(dialog).getByLabelText(en.commerce.productName), "Coffee");
    await user.clear(within(dialog).getByLabelText(en.commerce.priceLabel));
    await user.type(within(dialog).getByLabelText(en.commerce.priceLabel), "12.50");
    await user.clear(within(dialog).getByLabelText(en.commerce.stockLabel));
    await user.type(within(dialog).getByLabelText(en.commerce.stockLabel), "5");
    await user.click(within(dialog).getByRole("button", { name: en.commerce.addProduct }));
    expect(within(dialog).getAllByText("Coffee").length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(COMMERCE_STORAGE_KEY)).toContain("coffee");

    await user.type(within(dialog).getByLabelText(en.commerce.couponCode), "SAVE10");
    await user.clear(within(dialog).getByLabelText(en.commerce.couponPercent));
    await user.type(within(dialog).getByLabelText(en.commerce.couponPercent), "10");
    await user.click(within(dialog).getByRole("button", { name: en.commerce.addCoupon }));

    await user.click(within(dialog).getByRole("button", { name: en.commerce.addToCart }));
    await user.type(within(dialog).getByLabelText(en.commerce.cartCouponLabel), "save10");
    expect(within(dialog).getByTestId("commerce-total")).toHaveTextContent("$11.25");
    await user.click(within(dialog).getByRole("button", { name: en.commerce.checkout }));
    expect(await within(dialog).findByTestId("commerce-invoice")).toHaveTextContent("$12.50");
    expect(within(dialog).getByTestId("commerce-invoice")).toHaveTextContent("Discount: $1.25");
    expect(within(dialog).getByTestId("commerce-invoice")).toHaveTextContent("Total: $11.25");
    await user.click(within(dialog).getByRole("button", { name: en.commerce.markPaid }));
    expect(await within(dialog).findByText(en.commerce.webhookApplied)).toBeInTheDocument();
    expect(within(dialog).getByTestId("commerce-revenue")).toHaveTextContent("$11.25");

    await user.click(within(dialog).getByRole("button", { name: en.commerce.addSubscription }));
    expect(within(dialog).getByText("Gold plan")).toBeInTheDocument();
    expect(within(dialog).getByText(/active · monthly value/)).toBeInTheDocument();
    expect(loadCommerceStore().orders).toHaveLength(1);
  }, 30000);

  it("rejects invalid prices and renders Persian RTL labels", async () => {
    const user = userEvent.setup();
    const first = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ShopBuilderDialog projectName="Shop" onClose={() => undefined} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.commerce.title });
    await user.type(within(dialog).getByLabelText(en.commerce.productName), "Bad");
    await user.clear(within(dialog).getByLabelText(en.commerce.priceLabel));
    await user.type(within(dialog).getByLabelText(en.commerce.priceLabel), "1.234");
    await user.click(within(dialog).getByRole("button", { name: en.commerce.addProduct }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(en.commerce.invalidProduct);

    first.unmount();
    saveCommerceStore({
      catalog: [],
      coupons: [],
      orders: [],
      subscriptions: [],
      processedEvents: [],
      provider: "manual",
      currency: "EUR",
    });
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ShopBuilderDialog projectName="فروشگاه" onClose={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("dialog", { name: fa.commerce.title })).toBeInTheDocument();
  });
});
