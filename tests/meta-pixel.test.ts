import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";

import type { CartItem } from "@/features/cart/api";

let pixel: typeof import("@/lib/analytics/meta-pixel");
let cart: typeof import("@/features/cart/api");

// The test runner isolates this file. Leave the real SDK unloaded so events
// remain inspectable on its queue and no analytics requests leave the process.
before(async () => {
  process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789";
  pixel = await import("@/lib/analytics/meta-pixel");
  cart = await import("@/features/cart/api");
});

beforeEach(() => {
  const storage = new Map<string, string>();
  Object.assign(globalThis, {
    window: {
      location: new URL("https://shop.test/login"),
      navigator: {},
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    },
  });
  pixel.trackPageView(); // Reset the previous URL on a private route.
  window.location.pathname = "/products";
});

function events() {
  return window.fbq?.queue.filter(([action]) => action === "track") ?? [];
}

test("initializes once, deduplicates repeated renders and counts return visits", () => {
  pixel.trackPageView();
  pixel.trackPageView();
  window.location.search = "?page=2";
  pixel.trackPageView();
  window.location.pathname = "/profile";
  pixel.trackPageView();
  window.location.pathname = "/products";
  pixel.trackPageView();
  assert.equal(window.fbq?.disablePushState, true);
  assert.equal(window.fbq?.allowDuplicatePageViews, true);
  assert.deepEqual(
    window.fbq?.queue.filter(([key]) => key === "init"),
    [["init", "123456789"]],
  );
  assert.deepEqual(
    events().map((entry) => entry[1]),
    ["PageView", "PageView", "PageView"],
  );
});

test("private pages, sensitive URLs and browser opt-outs skip initialization", () => {
  for (const path of [
    "/admin",
    "/login",
    "/register",
    "/orders/123",
    "/?token=x",
    "/?search=x%40example.org",
  ]) {
    window.location.href = new URL(path, "https://shop.test").href;
    pixel.trackPageView();
    pixel.trackProductView("sku", 100);
  }
  window.location.href = "https://shop.test/";
  Object.assign(window.navigator, { doNotTrack: "1" });
  pixel.trackPageView();
  Object.assign(window.navigator, {
    doNotTrack: "0",
    globalPrivacyControl: true,
  });
  pixel.trackPageView();
  assert.equal(window.fbq, undefined);
});

const line: CartItem = {
  id: "line",
  productId: "one",
  name: "Item",
  image: null,
  quantity: 2,
  unitPrice: 19.99,
  originalPrice: 20,
  lineTotal: 39.98,
  stock: 10,
  status: "ACTIVE",
};

test("local additions track only added units, including bulk additions", () => {
  cart.addToLocalCart([line]);
  const snapshot = cart.addToLocalCart([line, { ...line, productId: "two" }]);
  assert.equal(snapshot.summary.totalItems, 6);
  const additions = events().filter(([, name]) => name === "AddToCart");
  assert.equal(additions.length, 3);
  assert.deepEqual(additions[1][2], {
    content_type: "product",
    contents: [{ id: "one", quantity: 2 }],
    value: 39.98,
    currency: "BDT",
  });
});

test("cart sync and guest cart merges do not replay additions", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ success: true, data: { items: [line], summary: {} } }),
  );
  await cart.fetchServerCartSnapshot();
  await cart.syncCartToServer([line]);
  await cart.mergeGuestCartToServer([line]);
  assert.deepEqual(events(), []);
});

test("server additions use the delta and skip failed requests", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ success: true, data: { ...line, quantity: 5 } }),
  );
  await cart.createCartItemOnServer("one", 2);
  fetch.mock.mockImplementation(async () =>
    Response.json({ success: false }, { status: 409 }),
  );
  await assert.rejects(cart.createCartItemOnServer("one", 2));
  assert.deepEqual(
    events().map((entry) => entry[1]),
    ["PageView", "AddToCart"],
  );
  assert.equal((events()[1][2] as { value: number }).value, 39.98);
});

test("checkout sends only product data and the server total", () => {
  const items = [{ ...line, buyingPrice: 4, customerName: "Shopper" }];
  pixel.trackCheckout("Purchase", items, { total: 50, currency: "BDT" });
  assert.deepEqual(events()[1], [
    "track",
    "Purchase",
    {
      content_type: "product",
      contents: [{ id: "one", quantity: 2 }],
      value: 50,
      currency: "BDT",
      num_items: 2,
    },
  ]);
});

test("a throwing SDK never blocks navigation or checkout", () => {
  pixel.trackPageView();
  window.fbq!.callMethod = () => {
    throw new Error("SDK unavailable");
  };
  window.location.pathname = "/checkout";
  assert.doesNotThrow(pixel.trackPageView);
  assert.doesNotThrow(() =>
    pixel.trackCheckout("Purchase", [line], { total: 50, currency: "BDT" }),
  );
});
