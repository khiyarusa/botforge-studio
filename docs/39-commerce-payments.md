# Stage 32 — Commerce & Payments (v3)

Stage 32 adds an exact minor-unit commerce engine and a visual **Shop builder**
on top of the existing generated shop blocks. All money math uses integer
cents/minor units, never binary floats.

## 1. Exact money math (minor units)

`apps/studio/src/commerce/model.ts`:

- `parseMajorToMinor("12.50") -> 1250` (string parsing, rejects >2 decimals,
  negatives and invalid input), `formatMinor(minor, currency)` (`$12.50`,
  `€…`, `£…`, `0.01 IRR`), `minorAmount` clamp, percentage discount rounding
  (`Math.round(subtotal * percent / 100)` capped at subtotal).
- Catalog: `normalizeProduct` validates id/name, integer `priceMinor >= 0`,
  bounded stock; `addProductToStore` upserts.
- Cart: `addCartLine` checks active/stock/quantity, merges lines;
  `updateCartQuantity` supports 0 removal; `cartSubtotal` sums exact integers.
- Coupons: code normalization, 1–90% off, `minSubtotalMinor`, `maxUses`/`used`,
  `evaluateCoupon` returns discount/total or plain errors
  (`coupon-invalid`, `coupon-minimum`, `coupon-used`).
- Orders: `createOrder` validates idempotency key (4–120 chars), returns the
  existing order on replay (`replayed: true`), rejects empty/out-of-stock carts,
  decrements stock and increments coupon use exactly once, creates pending order
  with provider/currency/total snapshot.
- Invoices: `invoiceLines` + `renderInvoiceText` render exact line/total text.
- Subscriptions: `startSubscription` + `advanceSubscription` with calendar
  month clamping (`Jan 31 -> Feb 28/29`, leap year handled) for monthly/yearly
  intervals; `salesAnalytics` computes paid revenue, average order, top
  products and monthly recurring value (`yearly/12`) in minor units.
- Payment webhooks: `processPaymentWebhook` deduplicates `eventId` replay,
  validates provider/amount/currency against the order, transitions
  pending→paid/failed once and caps processed event history at 500.
- Persistence: `loadCommerceStore`/`saveCommerceStore` validate localStorage
  `botforge.commerce.v1` and fall back safely on corrupt data.

## 2. Shop builder UI

`ShopBuilderDialog` (editor toolbar template button, EN/FA):

- Add products with price entered as major units (e.g. `12.50`, parsed via
  string to exact cents) and stock.
- Add coupons, add products to cart, set quantity and checkout coupon; live
  subtotal/discount/total preview uses exact minor math.
- Create order → invoice preview; simulate paid/failed payment webhooks (with
  replay dedupe) and watch revenue analytics update.
- Start monthly/yearly subscriptions with next billing date and active monthly
  value.
- All state persists locally; tests cover catalogue, coupon, exact `$11.25`
  invoice after 10% off `$12.50`, webhook paid analytics, subscription start,
  invalid price, persistence, Persian RTL labels.

## 3. Export parity & conformance

- Existing generated shop blocks (`shop_buy`, `shop_inventory_add`,
  `shop_inventory_count`, `shop_receipt`, `shop_set_payment_status`) remain
  supported in Python/TypeScript/Rust; new fixture
  `fixtures/ir/stage32-commerce.json` (inventory + purchase + payment status +
  receipt/report) is included in `capability_matrix` so the conformance corpus
  grows with commerce coverage.
- Generated bots keep payment state/stock in local database/state; the studio
  commerce engine is the exact-money reference for shop builder planning and
  receipts.

## 4. Evidence

- TS tests: `commerce/model.test.ts` (6 tests) and
  `Stage32ShopBuilder.test.tsx` (2 tests); total TS **333** (321 studio + 8 UI
  + 4 blocks), Rust **80** (capability matrix includes stage32 fixture).
- axe-core 19 screens (shop builder scanned, EN/FA/community) 0 serious/critical;
  56 PNG screenshots including `en-shop-builder` and `fa-shop-builder`.
- Budgets: 5 chunks, entry 157,644 B gzip, total JS 497,881 B gzip, CSS 22,780
  B gzip, largest raw 829,304 B — all under stage 19 gates.
