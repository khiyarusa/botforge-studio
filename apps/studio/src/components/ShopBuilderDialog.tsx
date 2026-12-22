import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import {
  addCartLine,
  addCouponToStore,
  addMonthsClamped,
  addProductToStore,
  cartSubtotal,
  createOrder,
  evaluateCoupon,
  formatMinor,
  loadCommerceStore,
  normalizeCoupon,
  normalizeProduct,
  parseMajorToMinor,
  processPaymentWebhook,
  renderInvoiceText,
  salesAnalytics,
  saveCommerceStore,
  startSubscription,
  type CartLine,
  type CommerceErrorCode,
  type CommerceStore,
  type Order,
} from "../commerce/model";
import { interpolate, useI18n } from "../i18n";

interface ShopBuilderDialogProps {
  projectName: string;
  onClose: () => void;
}

export function ShopBuilderDialog({ projectName, onClose }: ShopBuilderDialogProps) {
  const { t, number } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [store, setStore] = useState<CommerceStore>(() => loadCommerceStore());
  const [productName, setProductName] = useState("");
  const [price, setPrice] = useState("12.50");
  const [stock, setStock] = useState("10");
  const [couponCode, setCouponCode] = useState("");
  const [couponPercent, setCouponPercent] = useState("10");
  const [couponMin, setCouponMin] = useState("0");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartProductId, setCartProductId] = useState("");
  const [cartQuantity, setCartQuantity] = useState("1");
  const [checkoutCoupon, setCheckoutCoupon] = useState("");
  const [planName, setPlanName] = useState("Gold plan");
  const [planPrice, setPlanPrice] = useState("999");
  const [planInterval, setPlanInterval] = useState<"monthly" | "yearly">("monthly");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<string | null>(null);
  const [eventCounter, setEventCounter] = useState(1);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const errors = t.commerce.errors as Record<CommerceErrorCode, string>;
  const productError = (code: CommerceErrorCode) => errors[code] ?? code;

  function commit(next: CommerceStore) {
    setStore(next);
    saveCommerceStore(next);
  }

  function handleAddProduct() {
    setError(null);
    setMessage(null);
    const minor = parseMajorToMinor(price);
    const parsedStock = Number.parseInt(stock, 10);
    const product =
      minor === null
        ? null
        : normalizeProduct({
            id: productName,
            name: productName,
            priceMinor: minor,
            stock: Number.isFinite(parsedStock) ? parsedStock : -1,
          });
    if (!product) {
      setError(t.commerce.invalidProduct);
      return;
    }
    commit(addProductToStore(store, product));
    setCartProductId(product.id);
    setProductName("");
  }

  function handleAddCoupon() {
    setError(null);
    setMessage(null);
    const coupon = normalizeCoupon({
      code: couponCode,
      percentOff: Number(couponPercent),
      minSubtotalMinor: Number(couponMin) || 0,
    });
    if (!coupon) {
      setError(t.commerce.invalidCoupon);
      return;
    }
    commit(addCouponToStore(store, coupon));
    setCouponCode("");
  }

  function handleAddToCart() {
    setError(null);
    setMessage(null);
    const product = store.catalog.find((item) => item.id === cartProductId) ?? store.catalog[0];
    if (!product) {
      setError(t.commerce.catalogEmpty);
      return;
    }
    const result = addCartLine(cart, product, Number.parseInt(cartQuantity, 10));
    if (!result.ok) {
      setError(
        result.error === "out-of-stock" ? t.commerce.addCartError : productError(result.error),
      );
      return;
    }
    setCart(result.cart);
  }

  function handleCheckout() {
    setError(null);
    setMessage(null);
    const result = createOrder(store, {
      cart,
      userId: "owner",
      idempotencyKey: `ui-${Date.now()}-${cart.length}`,
      couponCode: checkoutCoupon,
    });
    if (!result.ok) {
      setError(productError(result.error));
      return;
    }
    commit(result.store);
    setInvoice(renderInvoiceText(result.order));
    setCart([]);
    setCheckoutCoupon("");
    setMessage(interpolate(t.commerce.orderCreated, { id: result.order.id }));
  }

  function handleWebhook(order: Order, status: "paid" | "failed") {
    setError(null);
    setMessage(null);
    const eventId = `evt-${order.id}-${eventCounter}`;
    const result = processPaymentWebhook(store, {
      eventId,
      orderId: order.id,
      provider: order.provider,
      status,
      amountMinor: order.totalMinor,
      currency: order.currency,
    });
    setEventCounter((value) => value + 1);
    if (!result.ok) {
      setError(productError(result.error));
      return;
    }
    commit(result.store);
    setMessage(result.duplicate ? t.commerce.webhookDuplicate : t.commerce.webhookApplied);
  }

  function handleAddSubscription() {
    setError(null);
    setMessage(null);
    const priceMinor = Number.parseInt(planPrice, 10);
    const result = startSubscription({
      userId: "owner",
      planName,
      priceMinor,
      currency: store.currency,
      interval: planInterval,
      startedAt: new Date().toISOString(),
    });
    if (!result.ok) {
      setError(productError(result.error));
      return;
    }
    commit({ ...store, subscriptions: [result.subscription, ...store.subscriptions] });
  }

  const catalogProduct =
    store.catalog.find((item) => item.id === cartProductId) ?? store.catalog[0];
  const subtotal = cartSubtotal(cart);
  const couponCodeTyped = checkoutCoupon.trim().toUpperCase();
  const coupon = store.coupons.find((item) => item.code === couponCodeTyped);
  const couponResult = evaluateCoupon(coupon, couponCodeTyped, subtotal);
  const discountMinor = couponResult.ok ? couponResult.discountMinor : 0;
  const totalMinor = couponResult.ok ? couponResult.totalMinor : subtotal;
  const analytics = salesAnalytics(store);
  const statusLabels: Record<Order["status"], string> = {
    pending: t.commerce.statusPending,
    paid: t.commerce.statusPaid,
    failed: t.commerce.statusFailed,
    cancelled: t.commerce.statusCancelled,
  };
  const pendingOrder = store.orders.find((order) => order.status === "pending");

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel commerce-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="commerce-title"
        aria-describedby="commerce-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="commerce-title">{t.commerce.title}</h2>
            <p id="commerce-subtitle" className="panel-subtitle">
              {t.commerce.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.commerce.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="advanced-panel-body commerce-body">
          <p className="field-hint">
            {interpolate(t.commerce.project, { name: projectName })} · {t.commerce.hint}
          </p>
          {error ? (
            <p className="backup-status backup-bad" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="backup-status backup-ok" role="status">
              {message}
            </p>
          ) : null}

          <section className="commerce-card" aria-labelledby="commerce-products-title">
            <h3 id="commerce-products-title">{t.commerce.productTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="commerce-product-name">{t.commerce.productName}</label>
                <input
                  id="commerce-product-name"
                  value={productName}
                  placeholder={t.commerce.productNamePlaceholder}
                  maxLength={80}
                  onChange={(event) => setProductName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-price">{t.commerce.priceLabel}</label>
                <input
                  id="commerce-price"
                  dir="ltr"
                  value={price}
                  maxLength={12}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-stock">{t.commerce.stockLabel}</label>
                <input
                  id="commerce-stock"
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                />
              </div>
            </div>
            <button type="button" className="primary-button" onClick={handleAddProduct}>
              {t.commerce.addProduct}
            </button>
          </section>

          <section className="commerce-card" aria-labelledby="commerce-catalog-title">
            <h3 id="commerce-catalog-title">{t.commerce.catalogTitle}</h3>
            {store.catalog.length === 0 ? (
              <p className="side-empty">{t.commerce.catalogEmpty}</p>
            ) : (
              <ul className="pack-list">
                {store.catalog.map((item) => (
                  <li key={item.id} className="pack-card">
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {formatMinor(item.priceMinor, store.currency)} · {t.commerce.stockLabel}:{" "}
                        {number(item.stock)}
                        {item.stock === 0 ? ` · ${t.commerce.outOfStock}` : ""}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="commerce-card" aria-labelledby="commerce-coupons-title">
            <h3 id="commerce-coupons-title">{t.commerce.couponTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="commerce-coupon-code">{t.commerce.couponCode}</label>
                <input
                  id="commerce-coupon-code"
                  dir="ltr"
                  value={couponCode}
                  maxLength={24}
                  onChange={(event) => setCouponCode(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-coupon-percent">{t.commerce.couponPercent}</label>
                <input
                  id="commerce-coupon-percent"
                  type="number"
                  min={1}
                  max={90}
                  value={couponPercent}
                  onChange={(event) => setCouponPercent(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-coupon-min">{t.commerce.couponMin}</label>
                <input
                  id="commerce-coupon-min"
                  type="number"
                  min={0}
                  value={couponMin}
                  onChange={(event) => setCouponMin(event.target.value)}
                />
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={handleAddCoupon}>
              {t.commerce.addCoupon}
            </button>
          </section>

          <section className="commerce-card" aria-labelledby="commerce-cart-title">
            <h3 id="commerce-cart-title">{t.commerce.cartTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="commerce-cart-product">{t.commerce.cartProduct}</label>
                <select
                  id="commerce-cart-product"
                  value={catalogProduct?.id ?? ""}
                  onChange={(event) => setCartProductId(event.target.value)}
                >
                  {store.catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="commerce-cart-quantity">{t.commerce.cartQuantity}</label>
                <input
                  id="commerce-cart-quantity"
                  type="number"
                  min={1}
                  value={cartQuantity}
                  onChange={(event) => setCartQuantity(event.target.value)}
                />
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={handleAddToCart}>
              {t.commerce.addToCart}
            </button>
            {cart.length === 0 ? (
              <p className="side-empty">{t.commerce.cartEmpty}</p>
            ) : (
              <ul className="pack-list">
                {cart.map((line) => (
                  <li key={line.productId} className="pack-card">
                    <span>
                      {line.quantity} × {line.name}
                    </span>
                    <strong>
                      {formatMinor(line.unitPriceMinor * line.quantity, store.currency)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
            <div className="field">
              <label htmlFor="commerce-checkout-coupon">{t.commerce.cartCouponLabel}</label>
              <input
                id="commerce-checkout-coupon"
                dir="ltr"
                value={checkoutCoupon}
                maxLength={24}
                onChange={(event) => setCheckoutCoupon(event.target.value)}
              />
            </div>
            <dl className="commerce-totals">
              <div>
                <dt>{t.commerce.subtotal}</dt>
                <dd>{formatMinor(subtotal, store.currency)}</dd>
              </div>
              <div>
                <dt>{t.commerce.discount}</dt>
                <dd>{formatMinor(discountMinor, store.currency)}</dd>
              </div>
              <div>
                <dt>{t.commerce.total}</dt>
                <dd data-testid="commerce-total">{formatMinor(totalMinor, store.currency)}</dd>
              </div>
            </dl>
            {couponCodeTyped && !couponResult.ok ? (
              <p className="field-hint" role="note">
                {productError(couponResult.error)}
              </p>
            ) : null}
            <button type="button" className="primary-button" onClick={handleCheckout}>
              {t.commerce.checkout}
            </button>
          </section>

          <section className="commerce-card" aria-labelledby="commerce-orders-title">
            <h3 id="commerce-orders-title">{t.commerce.ordersTitle}</h3>
            {store.orders.length === 0 ? (
              <p className="side-empty">{t.commerce.ordersEmpty}</p>
            ) : (
              <ul className="pack-list">
                {store.orders.slice(0, 5).map((order) => (
                  <li key={order.id} className="pack-card">
                    <div>
                      <strong dir="ltr">{order.id}</strong>
                      <small>
                        {formatMinor(order.totalMinor, order.currency)} ·{" "}
                        {statusLabels[order.status]}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {pendingOrder ? (
              <div className="backup-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleWebhook(pendingOrder, "paid")}
                >
                  {t.commerce.markPaid}
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => handleWebhook(pendingOrder, "failed")}
                >
                  {t.commerce.markFailed}
                </button>
              </div>
            ) : null}
            {invoice ? (
              <div>
                <h4>{t.commerce.invoiceTitle}</h4>
                <pre className="commerce-invoice" dir="ltr" data-testid="commerce-invoice">
                  {invoice}
                </pre>
              </div>
            ) : null}
          </section>

          <section className="commerce-card" aria-labelledby="commerce-subscriptions-title">
            <h3 id="commerce-subscriptions-title">{t.commerce.subscriptionTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="commerce-plan-name">{t.commerce.planName}</label>
                <input
                  id="commerce-plan-name"
                  value={planName}
                  maxLength={80}
                  onChange={(event) => setPlanName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-plan-price">{t.commerce.planPrice}</label>
                <input
                  id="commerce-plan-price"
                  type="number"
                  min={0}
                  value={planPrice}
                  onChange={(event) => setPlanPrice(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="commerce-plan-interval">{t.commerce.planInterval}</label>
                <select
                  id="commerce-plan-interval"
                  value={planInterval}
                  onChange={(event) => setPlanInterval(event.target.value as "monthly" | "yearly")}
                >
                  <option value="monthly">{t.commerce.monthly}</option>
                  <option value="yearly">{t.commerce.yearly}</option>
                </select>
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={handleAddSubscription}>
              {t.commerce.addSubscription}
            </button>
            {store.subscriptions.length === 0 ? (
              <p className="side-empty">{t.commerce.subscriptionsEmpty}</p>
            ) : (
              <>
                <p className="field-hint">
                  {interpolate(t.commerce.subscriptionsActive, {
                    count: number(analytics.activeSubscriptions),
                    value: formatMinor(analytics.mrrMinor, store.currency),
                  })}
                </p>
                <ul className="pack-list">
                  {store.subscriptions.slice(0, 4).map((subscription) => (
                    <li key={subscription.id} className="pack-card">
                      <div>
                        <strong>{subscription.planName}</strong>
                        <small>
                          {formatMinor(subscription.priceMinor, subscription.currency)} ·{" "}
                          {interpolate(t.commerce.nextBilling, {
                            date: addMonthsClamped(new Date(subscription.nextBillingAt), 0)
                              .toISOString()
                              .slice(0, 10),
                          })}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="commerce-card" aria-labelledby="commerce-analytics-title">
            <h3 id="commerce-analytics-title">{t.commerce.analyticsTitle}</h3>
            <div className="analytics-metrics">
              <div className="analytics-metric">
                <span>{t.commerce.analyticsOrders}</span>
                <strong>{number(analytics.orders)}</strong>
              </div>
              <div className="analytics-metric">
                <span>{t.commerce.analyticsPaid}</span>
                <strong>{number(analytics.paidOrders)}</strong>
              </div>
              <div className="analytics-metric">
                <span>{t.commerce.analyticsRevenue}</span>
                <strong data-testid="commerce-revenue">
                  {formatMinor(analytics.revenueMinor, store.currency)}
                </strong>
              </div>
              <div className="analytics-metric">
                <span>{t.commerce.analyticsAverage}</span>
                <strong>{formatMinor(analytics.averageOrderMinor, store.currency)}</strong>
              </div>
            </div>
            {analytics.topProducts.length > 0 ? (
              <>
                <h4>{t.commerce.analyticsTopProducts}</h4>
                <ul className="analytics-bars">
                  {analytics.topProducts.slice(0, 4).map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <span>{number(item.quantity)}</span>
                      <strong>{formatMinor(item.revenueMinor, store.currency)}</strong>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        </div>
        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.commerce.close}
          </button>
        </div>
      </div>
    </div>
  );
}
