import { metaPixelId } from "@/lib/config/meta-pixel";
import { siteConfig } from "@/lib/seo/site";

type Pixel = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Pixel;
  loaded: boolean;
  version: string;
  disablePushState: boolean;
  allowDuplicatePageViews: boolean;
};

declare global {
  interface Window {
    fbq?: Pixel;
    _fbq?: Pixel;
  }
}

const privatePath = /^\/(admin|api|login|register|profile|orders)(\/|$)/i;
const privateParam =
  /^(?:code|email|phone|password|token|access_token|id_token|reset_token)$/i;

export function canTrackPage(pathname: string, params: URLSearchParams) {
  if (
    !metaPixelId ||
    typeof window === "undefined" ||
    privatePath.test(pathname)
  ) {
    return false;
  }
  const { navigator } = window;
  if (
    navigator.doNotTrack === "1" ||
    ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)
  ) {
    return false;
  }
  // Meta includes the current URL even when no custom parameters are sent.
  for (const [key, value] of params) {
    if (privateParam.test(key) || value.includes("@")) return false;
  }
  return true;
}

// Queue events until fbevents.js attaches callMethod, including during hydration.
function getPixel(): Pixel {
  if (typeof window.fbq === "function") return window.fbq;

  const fbq: Pixel = (...args) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  };
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  // Disable automatic history events, but let the router send more than
  // one manual PageView per document. We deduplicate by URL below.
  fbq.disablePushState = true;
  fbq.allowDuplicatePageViews = true;
  window.fbq = fbq;
  window._fbq = fbq;
  fbq("set", "autoConfig", false, metaPixelId);
  fbq("init", metaPixelId);
  return fbq;
}

type Line = { productId: string | null; quantity: number };
type Totals = { total: number; currency: string };
type CommerceEvent = {
  name: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";
  items: Line[];
  totals: Totals;
};

let lastPage: string | undefined;

function track(event?: CommerceEvent) {
  if (typeof window === "undefined") return;
  const { pathname, search } = window.location;
  if (!canTrackPage(pathname, new URLSearchParams(search))) {
    lastPage = undefined;
    return;
  }

  try {
    const fbq = getPixel();
    const page = pathname + search;
    // A product can hydrate before the layout's navigation listener.
    if (page !== lastPage) {
      fbq("track", "PageView");
      lastPage = page;
    }
    if (!event) return;

    const { name, items, totals } = event;
    const contents = items.flatMap(({ productId, quantity }) =>
      productId ? [{ id: productId, quantity }] : [],
    );
    if (!contents.length || !Number.isFinite(totals.total)) return;

    fbq("track", name, {
      content_type: "product",
      contents,
      currency: totals.currency,
      value: totals.total,
      ...(name === "InitiateCheckout" || name === "Purchase"
        ? { num_items: contents.reduce((sum, item) => sum + item.quantity, 0) }
        : {}),
    });
  } catch {
    // Pixel failures must never interrupt navigation, cart or checkout.
  }
}

export function trackPageView() {
  track();
}

export function trackProductView(productId: string, unitPrice: number) {
  track({
    name: "ViewContent",
    items: [{ productId, quantity: 1 }],
    totals: { total: unitPrice, currency: siteConfig.currency },
  });
}

export function trackAddToCart(
  productId: string,
  unitPrice: number,
  quantity: number,
) {
  track({
    name: "AddToCart",
    items: [{ productId, quantity }],
    totals: {
      total: Math.round(unitPrice * quantity * 100) / 100,
      currency: siteConfig.currency,
    },
  });
}

export function trackCheckout(
  name: "InitiateCheckout" | "Purchase",
  items: Line[],
  totals: Totals,
) {
  track({ name, items, totals });
}
