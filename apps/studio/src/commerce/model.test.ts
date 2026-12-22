import { describe, expect, it } from "vitest";

import {
  addCartLine,
  addCouponToStore,
  addMonthsClamped,
  addProductToStore,
  advanceSubscription,
  cartSubtotal,
  createOrder,
  emptyCommerceStore,
  evaluateCoupon,
  formatMinor,
  parseMajorToMinor,
  processPaymentWebhook,
  renderInvoiceText,
  salesAnalytics,
  startSubscription,
  updateCartQuantity,
} from "./model";

function storeWithCoffee() {
  let store = emptyCommerceStore();
  store = addProductToStore(store, {
    id: "coffee",
    name: "Coffee",
    priceMinor: 1250,
    stock: 3,
    active: true,
  });
  store = addProductToStore(store, {
    id: "cake",
    name: "Cake",
    priceMinor: 500,
    stock: 5,
    active: true,
  });
  store = addCouponToStore(store, {
    code: "SAVE10",
    percentOff: 10,
    minSubtotalMinor: 1000,
    maxUses: 2,
    used: 0,
    active: true,
  });
  return store;
}

describe("stage 32 exact minor-unit commerce engine", () => {
  it("parses and formats money in integer cents without float drift", () => {
    expect(parseMajorToMinor("12.50")).toBe(1250);
    expect(parseMajorToMinor("0.01")).toBe(1);
    expect(parseMajorToMinor("12.345")).toBeNull();
    expect(parseMajorToMinor("-1")).toBeNull();
    expect(formatMinor(1250, "USD")).toBe("$12.50");
    expect(formatMinor(1, "IRR")).toBe("0.01 IRR");
    expect(10 + 20).toBe(30);
  });

  it("manages cart quantities, stock limits and subtotals", () => {
    const store = storeWithCoffee();
    const added = addCartLine([], store.catalog[0]!, 2);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(cartSubtotal(added.cart)).toBe(2500);
    const over = addCartLine(added.cart, store.catalog[0]!, 5);
    expect(over).toEqual({ ok: false, error: "out-of-stock" });
    const updated = updateCartQuantity(added.cart, "coffee", 3, store.catalog);
    expect(updated.ok && cartSubtotal(updated.cart)).toBe(3750);
    const removed = updateCartQuantity(added.cart, "coffee", 0, store.catalog);
    expect(removed).toMatchObject({ ok: true, cart: [] });
  });

  it("evaluates coupons with percent rounding, minimums and usage limits", () => {
    const store = storeWithCoffee();
    const coupon = store.coupons[0]!;
    expect(evaluateCoupon(coupon, "save10", 1250)).toMatchObject({
      ok: true,
      discountMinor: 125,
      totalMinor: 1125,
    });
    expect(evaluateCoupon(coupon, "SAVE10", 900)).toEqual({ ok: false, error: "coupon-minimum" });
    expect(evaluateCoupon(coupon, "NOPE", 1250)).toEqual({ ok: false, error: "coupon-invalid" });
    const result = createOrder(store, {
      cart: [{ productId: "coffee", name: "Coffee", unitPriceMinor: 1250, quantity: 1 }],
      userId: "u1",
      idempotencyKey: "key-1",
      couponCode: "SAVE10",
      now: 1000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.order.totalMinor).toBe(1125);
    const second = createOrder(storeWithCoffee(), {
      cart: [{ productId: "coffee", name: "Coffee", unitPriceMinor: 1250, quantity: 1 }],
      userId: "u1",
      idempotencyKey: "key-1",
      couponCode: "SAVE10",
      now: 1000,
    });
    expect(second.ok).toBe(true);
  });

  it("creates idempotent orders, decrements stock and rejects bad carts", () => {
    const store = storeWithCoffee();
    const cart = [{ productId: "coffee", name: "Coffee", unitPriceMinor: 1250, quantity: 2 }];
    const first = createOrder(store, { cart, userId: "u1", idempotencyKey: "same-key", now: 1000 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.replayed).toBe(false);
    expect(first.order.totalMinor).toBe(2500);
    expect(first.store.catalog.find((item) => item.id === "coffee")?.stock).toBe(1);
    const replay = createOrder(first.store, {
      cart,
      userId: "u1",
      idempotencyKey: "same-key",
      now: 2000,
    });
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.replayed).toBe(true);
      expect(replay.order.id).toBe(first.order.id);
    }
    const tooMany = createOrder(first.store, {
      cart,
      userId: "u2",
      idempotencyKey: "other-key",
    });
    expect(tooMany).toMatchObject({ ok: false, error: "out-of-stock" });
    expect(createOrder(store, { cart: [], userId: "u1", idempotencyKey: "key-2" })).toMatchObject({
      ok: false,
      error: "empty-cart",
    });
    expect(createOrder(store, { cart, userId: "u1", idempotencyKey: "x" })).toMatchObject({
      ok: false,
      error: "idempotency-key",
    });
  });

  it("handles payment webhooks idempotently, validates amounts and computes analytics", () => {
    const store = storeWithCoffee();
    const cart = [{ productId: "coffee", name: "Coffee", unitPriceMinor: 1250, quantity: 1 }];
    const created = createOrder(store, {
      cart,
      userId: "u1",
      idempotencyKey: "webhook-key",
      provider: "stripe",
      now: 1000,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const event = {
      eventId: "evt-1",
      orderId: created.order.id,
      provider: "stripe" as const,
      status: "paid" as const,
      amountMinor: 1250,
      currency: "USD" as const,
    };
    const wrong = processPaymentWebhook(created.store, { ...event, amountMinor: 999 });
    expect(wrong).toMatchObject({ ok: false, error: "wrong-amount" });
    const wrongProvider = processPaymentWebhook(created.store, {
      ...event,
      provider: "manual",
    });
    expect(wrongProvider).toMatchObject({ ok: false, error: "wrong-provider" });
    const paid = processPaymentWebhook(created.store, event);
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    expect(paid.order.status).toBe("paid");
    expect(paid.duplicate).toBe(false);
    const replay = processPaymentWebhook(paid.store, event);
    expect(replay).toMatchObject({ ok: true, duplicate: true });
    const analytics = salesAnalytics(paid.store);
    expect(analytics).toMatchObject({
      orders: 1,
      paidOrders: 1,
      revenueMinor: 1250,
      averageOrderMinor: 1250,
    });
    expect(analytics.topProducts[0]).toEqual({
      name: "Coffee",
      quantity: 1,
      revenueMinor: 1250,
    });
    const invoice = renderInvoiceText(paid.order);
    expect(invoice).toContain("Coffee");
    expect(invoice).toContain("$12.50");
    expect(invoice).toContain("paid");
  });

  it("clamps subscription billing dates and computes monthly value", () => {
    const jan31 = addMonthsClamped(new Date("2026-01-31T10:00:00Z"), 1);
    expect(jan31.toISOString().slice(0, 10)).toBe("2026-02-28");
    const feb29 = addMonthsClamped(new Date("2024-01-31T00:00:00Z"), 1);
    expect(feb29.toISOString().slice(0, 10)).toBe("2024-02-29");
    const started = startSubscription({
      userId: "u1",
      planName: "Gold",
      priceMinor: 1200,
      interval: "yearly",
      startedAt: "2026-01-31T00:00:00Z",
      now: 1000,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.subscription.nextBillingAt.slice(0, 10)).toBe("2027-01-31");
    const advanced = advanceSubscription(started.subscription, "2027-01-31T00:00:00Z");
    expect(advanced?.nextBillingAt.slice(0, 10)).toBe("2028-01-31");
    const store = { ...storeWithCoffee(), subscriptions: [started.subscription] };
    expect(salesAnalytics(store).mrrMinor).toBe(100);
    expect(salesAnalytics(store).activeSubscriptions).toBe(1);
  });
});
