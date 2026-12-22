export const COMMERCE_STORAGE_KEY = "botforge.commerce.v1";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "IRR";
export type PaymentProvider = "telegram_payments" | "stripe" | "manual";
export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";
export type BillingInterval = "monthly" | "yearly";

export interface Product {
  id: string;
  name: string;
  priceMinor: number;
  stock: number;
  active: boolean;
}

export interface Coupon {
  code: string;
  percentOff: number;
  minSubtotalMinor: number;
  maxUses: number;
  used: number;
  active: boolean;
}

export interface CartLine {
  productId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  lines: CartLine[];
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  currency: CurrencyCode;
  provider: PaymentProvider;
  status: OrderStatus;
  idempotencyKey: string;
  couponCode: string | null;
  createdAt: string;
  paidAt?: string;
}

export interface Subscription {
  id: string;
  userId: string;
  planName: string;
  priceMinor: number;
  currency: CurrencyCode;
  interval: BillingInterval;
  status: "active" | "cancelled";
  nextBillingAt: string;
}

export interface PaymentEvent {
  eventId: string;
  orderId: string;
  provider: PaymentProvider;
  status: "paid" | "failed";
  amountMinor: number;
  currency: CurrencyCode;
}

export interface CommerceStore {
  catalog: Product[];
  coupons: Coupon[];
  orders: Order[];
  subscriptions: Subscription[];
  processedEvents: string[];
  provider: PaymentProvider;
  currency: CurrencyCode;
}

export type CommerceErrorCode =
  | "invalid-product"
  | "invalid-stock"
  | "invalid-quantity"
  | "out-of-stock"
  | "empty-cart"
  | "coupon-invalid"
  | "coupon-minimum"
  | "coupon-used"
  | "idempotency-key"
  | "order-missing"
  | "wrong-amount"
  | "wrong-provider"
  | "duplicate-event"
  | "invalid-date";

export function emptyCommerceStore(): CommerceStore {
  return {
    catalog: [],
    coupons: [],
    orders: [],
    subscriptions: [],
    processedEvents: [],
    provider: "telegram_payments",
    currency: "USD",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function minorAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

export function parseMajorToMinor(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, "");
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const whole = Number.parseInt(match[1]!, 10);
  const fraction = Number.parseInt((match[2] ?? "").padEnd(2, "0"), 10);
  return whole * 100 + fraction;
}

export function formatMinor(minor: number, currency: CurrencyCode = "USD"): string {
  const safe = minorAmount(minor);
  const whole = Math.floor(safe / 100);
  const fraction = String(safe % 100).padStart(2, "0");
  const symbol =
    currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "";
  return symbol ? `${symbol}${whole}.${fraction}` : `${whole}.${fraction} ${currency}`;
}

export function applyPercentDiscount(subtotalMinor: number, percentOff: number): number {
  const subtotal = minorAmount(subtotalMinor);
  const percent = Math.min(100, Math.max(0, Math.round(percentOff)));
  return Math.min(subtotal, Math.round((subtotal * percent) / 100));
}

export function normalizeProduct(input: {
  id: string;
  name: string;
  priceMinor: number;
  stock: number;
}): Product | null {
  const id = input.id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .slice(0, 40);
  const name = input.name.trim().slice(0, 80);
  if (id.length < 2 || name.length < 2) return null;
  if (!Number.isFinite(input.priceMinor) || input.priceMinor < 0) return null;
  if (!Number.isFinite(input.stock) || input.stock < 0) return null;
  return {
    id,
    name,
    priceMinor: Math.round(input.priceMinor),
    stock: Math.min(1_000_000, Math.trunc(input.stock)),
    active: true,
  };
}

export function addProductToStore(store: CommerceStore, product: Product): CommerceStore {
  const existingIndex = store.catalog.findIndex((item) => item.id === product.id);
  const catalog =
    existingIndex >= 0
      ? store.catalog.map((item, index) => (index === existingIndex ? product : item))
      : [...store.catalog, product];
  return { ...store, catalog };
}

export function normalizeCoupon(input: {
  code: string;
  percentOff: number;
  minSubtotalMinor?: number;
  maxUses?: number;
}): Coupon | null {
  const code = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);
  if (code.length < 3) return null;
  if (!Number.isFinite(input.percentOff) || input.percentOff <= 0 || input.percentOff > 90) {
    return null;
  }
  return {
    code,
    percentOff: Math.round(input.percentOff),
    minSubtotalMinor: minorAmount(input.minSubtotalMinor ?? 0),
    maxUses: Math.max(1, Math.trunc(input.maxUses ?? 100)),
    used: 0,
    active: true,
  };
}

export function addCouponToStore(store: CommerceStore, coupon: Coupon): CommerceStore {
  const exists = store.coupons.some((item) => item.code === coupon.code);
  return {
    ...store,
    coupons: exists
      ? store.coupons.map((item) => (item.code === coupon.code ? coupon : item))
      : [...store.coupons, coupon],
  };
}

export function addCartLine(
  cart: readonly CartLine[],
  product: Product,
  quantity: number,
): { ok: true; cart: CartLine[] } | { ok: false; error: CommerceErrorCode } {
  if (!product.active) return { ok: false, error: "out-of-stock" };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return { ok: false, error: "invalid-quantity" };
  }
  const existing = cart.find((line) => line.productId === product.id);
  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  if (nextQuantity > product.stock) return { ok: false, error: "out-of-stock" };
  const nextLine: CartLine = {
    productId: product.id,
    name: product.name,
    unitPriceMinor: product.priceMinor,
    quantity: nextQuantity,
  };
  return {
    ok: true,
    cart: existing
      ? cart.map((line) => (line.productId === product.id ? nextLine : line))
      : [...cart, nextLine],
  };
}

export function updateCartQuantity(
  cart: readonly CartLine[],
  productId: string,
  quantity: number,
  products: readonly Product[],
): { ok: true; cart: CartLine[] } | { ok: false; error: CommerceErrorCode } {
  if (quantity === 0) {
    return { ok: true, cart: cart.filter((line) => line.productId !== productId) };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return { ok: false, error: "invalid-quantity" };
  }
  const product = products.find((item) => item.id === productId);
  if (!product) return { ok: false, error: "invalid-product" };
  if (quantity > product.stock) return { ok: false, error: "out-of-stock" };
  return {
    ok: true,
    cart: cart.map((line) =>
      line.productId === productId
        ? { ...line, quantity, unitPriceMinor: product.priceMinor }
        : line,
    ),
  };
}

export function cartSubtotal(cart: readonly CartLine[]): number {
  return cart.reduce(
    (total, line) =>
      total + minorAmount(line.unitPriceMinor) * Math.max(0, Math.trunc(line.quantity)),
    0,
  );
}

export function evaluateCoupon(
  coupon: Coupon | undefined,
  code: string,
  subtotalMinor: number,
):
  | { ok: true; discountMinor: number; totalMinor: number; coupon: Coupon }
  | { ok: false; error: CommerceErrorCode } {
  if (!code.trim()) {
    return {
      ok: true,
      discountMinor: 0,
      totalMinor: minorAmount(subtotalMinor),
      coupon: { code: "", percentOff: 0, minSubtotalMinor: 0, maxUses: 0, used: 0, active: false },
    };
  }
  if (!coupon || !coupon.active || coupon.code !== code.trim().toUpperCase()) {
    return { ok: false, error: "coupon-invalid" };
  }
  if (coupon.used >= coupon.maxUses) return { ok: false, error: "coupon-used" };
  if (minorAmount(subtotalMinor) < coupon.minSubtotalMinor) {
    return { ok: false, error: "coupon-minimum" };
  }
  const discountMinor = applyPercentDiscount(subtotalMinor, coupon.percentOff);
  return {
    ok: true,
    discountMinor,
    totalMinor: minorAmount(subtotalMinor) - discountMinor,
    coupon,
  };
}

export function createOrder(
  store: CommerceStore,
  input: {
    cart: readonly CartLine[];
    userId: string;
    idempotencyKey: string;
    couponCode?: string;
    provider?: PaymentProvider;
    now?: number;
  },
):
  | { ok: true; store: CommerceStore; order: Order; replayed: boolean }
  | { ok: false; error: CommerceErrorCode; store: CommerceStore } {
  const key = input.idempotencyKey.trim();
  if (key.length < 4 || key.length > 120) {
    return { ok: false, error: "idempotency-key", store };
  }
  const existing = store.orders.find(
    (order) => order.userId === input.userId && order.idempotencyKey === key,
  );
  if (existing) {
    return { ok: true, store, order: existing, replayed: true };
  }
  if (input.cart.length === 0) {
    return { ok: false, error: "empty-cart", store };
  }
  const lines: CartLine[] = [];
  for (const line of input.cart) {
    const product = store.catalog.find((item) => item.id === line.productId);
    if (!product) return { ok: false, error: "invalid-product", store };
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      return { ok: false, error: "invalid-quantity", store };
    }
    if (line.quantity > product.stock) return { ok: false, error: "out-of-stock", store };
    lines.push({
      productId: product.id,
      name: product.name,
      unitPriceMinor: product.priceMinor,
      quantity: line.quantity,
    });
  }
  const subtotal = cartSubtotal(lines);
  const couponCode = (input.couponCode ?? "").trim().toUpperCase();
  const coupon = store.coupons.find((item) => item.code === couponCode);
  const discount = evaluateCoupon(coupon, couponCode, subtotal);
  if (!discount.ok) return { ok: false, error: discount.error, store };
  const now = input.now ?? Date.now();
  const order: Order = {
    id: `ord-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    userId: input.userId.slice(0, 80),
    lines,
    subtotalMinor: subtotal,
    discountMinor: discount.ok ? discount.discountMinor : 0,
    totalMinor: discount.ok ? discount.totalMinor : subtotal,
    currency: store.currency,
    provider: input.provider ?? store.provider,
    status: "pending",
    idempotencyKey: key,
    couponCode: couponCode || null,
    createdAt: new Date(now).toISOString(),
  };
  const coupons = couponCode
    ? store.coupons.map((item) =>
        item.code === couponCode ? { ...item, used: item.used + 1 } : item,
      )
    : store.coupons;
  const catalog = store.catalog.map((product) => {
    const line = lines.find((item) => item.productId === product.id);
    return line ? { ...product, stock: Math.max(0, product.stock - line.quantity) } : product;
  });
  return {
    ok: true,
    store: { ...store, coupons, catalog, orders: [order, ...store.orders] },
    order,
    replayed: false,
  };
}

export function processPaymentWebhook(
  store: CommerceStore,
  event: PaymentEvent,
):
  | { ok: true; store: CommerceStore; order: Order; duplicate: boolean }
  | { ok: false; error: CommerceErrorCode; store: CommerceStore } {
  const eventId = event.eventId.trim();
  if (eventId.length < 3) return { ok: false, error: "duplicate-event", store };
  if (store.processedEvents.includes(eventId)) {
    const order = store.orders.find((item) => item.id === event.orderId);
    if (!order) return { ok: false, error: "order-missing", store };
    return { ok: true, store, order, duplicate: true };
  }
  const order = store.orders.find((item) => item.id === event.orderId);
  if (!order) return { ok: false, error: "order-missing", store };
  if (event.amountMinor !== order.totalMinor || event.currency !== order.currency) {
    return { ok: false, error: "wrong-amount", store };
  }
  if (event.provider !== order.provider) {
    return { ok: false, error: "wrong-provider", store };
  }
  if (order.status !== "pending") {
    return { ok: true, store, order, duplicate: true };
  }
  const now = new Date().toISOString();
  const updated: Order =
    event.status === "paid"
      ? { ...order, status: "paid", paidAt: now }
      : { ...order, status: "failed" };
  return {
    ok: true,
    store: {
      ...store,
      orders: store.orders.map((item) => (item.id === order.id ? updated : item)),
      processedEvents: [...store.processedEvents.slice(-499), eventId],
    },
    order: updated,
    duplicate: false,
  };
}

export function addMonthsClamped(date: Date, months: number): Date {
  if (Number.isNaN(date.getTime())) return new Date(Number.NaN);
  const day = date.getUTCDate();
  const target = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + months,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

export function startSubscription(input: {
  userId: string;
  planName: string;
  priceMinor: number;
  currency?: CurrencyCode;
  interval: BillingInterval;
  startedAt: string;
  now?: number;
}): { ok: true; subscription: Subscription } | { ok: false; error: CommerceErrorCode } {
  const started = new Date(input.startedAt);
  if (Number.isNaN(started.getTime())) return { ok: false, error: "invalid-date" };
  if (!Number.isFinite(input.priceMinor) || input.priceMinor < 0) {
    return { ok: false, error: "invalid-product" };
  }
  const next = addMonthsClamped(started, input.interval === "yearly" ? 12 : 1);
  const now = input.now ?? Date.now();
  return {
    ok: true,
    subscription: {
      id: `sub-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userId: input.userId.slice(0, 80),
      planName: input.planName.trim().slice(0, 80) || "Plan",
      priceMinor: Math.round(input.priceMinor),
      currency: input.currency ?? "USD",
      interval: input.interval,
      status: "active",
      nextBillingAt: next.toISOString(),
    },
  };
}

export function advanceSubscription(subscription: Subscription, at: string): Subscription | null {
  const date = new Date(at || subscription.nextBillingAt);
  if (Number.isNaN(date.getTime())) return null;
  return {
    ...subscription,
    nextBillingAt: addMonthsClamped(
      date,
      subscription.interval === "yearly" ? 12 : 1,
    ).toISOString(),
  };
}

export function invoiceLines(order: Order): Array<{
  name: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}> {
  return order.lines.map((line) => ({
    name: line.name,
    quantity: line.quantity,
    unitPriceMinor: line.unitPriceMinor,
    lineTotalMinor: line.unitPriceMinor * line.quantity,
  }));
}

export function renderInvoiceText(order: Order): string {
  const rows = invoiceLines(order)
    .map(
      (line) =>
        `${line.quantity} x ${line.name} @ ${formatMinor(line.unitPriceMinor, order.currency)} = ${formatMinor(line.lineTotalMinor, order.currency)}`,
    )
    .join("\n");
  return [
    `Invoice ${order.id}`,
    `Status: ${order.status}`,
    rows,
    `Subtotal: ${formatMinor(order.subtotalMinor, order.currency)}`,
    `Discount: ${formatMinor(order.discountMinor, order.currency)}`,
    `Total: ${formatMinor(order.totalMinor, order.currency)}`,
  ].join("\n");
}

export interface SalesAnalytics {
  orders: number;
  paidOrders: number;
  pendingOrders: number;
  revenueMinor: number;
  averageOrderMinor: number;
  topProducts: Array<{ name: string; quantity: number; revenueMinor: number }>;
  activeSubscriptions: number;
  mrrMinor: number;
}

export function salesAnalytics(store: CommerceStore): SalesAnalytics {
  const paid = store.orders.filter((order) => order.status === "paid");
  const revenueMinor = paid.reduce((sum, order) => sum + order.totalMinor, 0);
  const productTotals = new Map<string, { name: string; quantity: number; revenueMinor: number }>();
  for (const order of paid) {
    for (const line of order.lines) {
      const current = productTotals.get(line.productId) ?? {
        name: line.name,
        quantity: 0,
        revenueMinor: 0,
      };
      current.quantity += line.quantity;
      current.revenueMinor += line.unitPriceMinor * line.quantity;
      productTotals.set(line.productId, current);
    }
  }
  const topProducts = [...productTotals.values()].sort(
    (a, b) => b.revenueMinor - a.revenueMinor || a.name.localeCompare(b.name),
  );
  const activeSubs = store.subscriptions.filter((sub) => sub.status === "active");
  return {
    orders: store.orders.length,
    paidOrders: paid.length,
    pendingOrders: store.orders.filter((order) => order.status === "pending").length,
    revenueMinor,
    averageOrderMinor: paid.length > 0 ? Math.round(revenueMinor / paid.length) : 0,
    topProducts,
    activeSubscriptions: activeSubs.length,
    mrrMinor: activeSubs.reduce(
      (sum, sub) =>
        sum + (sub.interval === "yearly" ? Math.round(sub.priceMinor / 12) : sub.priceMinor),
      0,
    ),
  };
}

function normalizeStore(raw: unknown): CommerceStore {
  if (!isRecord(raw)) return emptyCommerceStore();
  const store = emptyCommerceStore();
  if (Array.isArray(raw.catalog)) {
    store.catalog = raw.catalog.flatMap((item) => {
      if (!isRecord(item)) return [];
      const normalized = normalizeProduct({
        id: String(item.id ?? ""),
        name: String(item.name ?? ""),
        priceMinor: Number(item.priceMinor),
        stock: Number(item.stock),
      });
      return normalized ? [{ ...normalized, active: item.active !== false }] : [];
    });
  }
  if (Array.isArray(raw.coupons)) {
    store.coupons = raw.coupons.flatMap((item) => {
      if (!isRecord(item)) return [];
      const normalized = normalizeCoupon({
        code: String(item.code ?? ""),
        percentOff: Number(item.percentOff),
        minSubtotalMinor: Number(item.minSubtotalMinor ?? 0),
        maxUses: Number(item.maxUses ?? 100),
      });
      return normalized
        ? [
            {
              ...normalized,
              used: Math.max(0, Number(item.used) || 0),
              active: item.active !== false,
            },
          ]
        : [];
    });
  }
  if (Array.isArray(raw.orders)) {
    store.orders = raw.orders.filter(
      (item): item is Order =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.userId === "string" &&
        Array.isArray(item.lines) &&
        typeof item.totalMinor === "number",
    );
  }
  if (Array.isArray(raw.subscriptions)) {
    store.subscriptions = raw.subscriptions.filter(
      (item): item is Subscription =>
        isRecord(item) && typeof item.id === "string" && typeof item.planName === "string",
    );
  }
  if (Array.isArray(raw.processedEvents)) {
    store.processedEvents = raw.processedEvents.filter(
      (item): item is string => typeof item === "string",
    );
  }
  if (["telegram_payments", "stripe", "manual"].includes(String(raw.provider))) {
    store.provider = raw.provider as PaymentProvider;
  }
  if (["USD", "EUR", "GBP", "IRR"].includes(String(raw.currency))) {
    store.currency = raw.currency as CurrencyCode;
  }
  return store;
}

export function loadCommerceStore(): CommerceStore {
  try {
    if (typeof window === "undefined") return emptyCommerceStore();
    const raw = window.localStorage.getItem(COMMERCE_STORAGE_KEY);
    if (!raw) return emptyCommerceStore();
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyCommerceStore();
  }
}

export function saveCommerceStore(store: CommerceStore): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(COMMERCE_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
