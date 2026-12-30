import { readLocalCart, upsertLocalCartItem, writeLocalCart } from "@/features/cart/storage";
import { computeCartSummary } from "@/features/cart/summary";
import { readApiData } from "@/features/http/api-envelope";
import { trackAddToCart } from "@/lib/analytics/meta-pixel";

export type CartStatus = "ACTIVE" | "INACTIVE";

export type CartItem = {
  id: string;
  productId: string;
  slug?: string | null;
  variantId?: string | null;
  sku?: string | null;
  color?: string | null;
  size?: string | null;
  name: string;
  image: string | null;
  quantity: number;
  unitPrice: number;
  originalPrice: number;
  lineTotal: number;
  stock: number;
  status: CartStatus;
};

export type CartSummary = {
  totalItems: number;
  subtotal: number;
  totalDiscount: number;
  finalTotal: number;
};

export type CartSnapshot = {
  items: CartItem[];
  summary: CartSummary;
};

export function canUseServerCart(role: string | undefined, status: string): boolean {
  return status === "authenticated" && (role === "USER" || role === "ADMIN");
}

export async function fetchServerCartSnapshot(): Promise<CartSnapshot> {
  const response = await fetch("/api/cart", {
    method: "GET",
    cache: "no-store",
  });

  return readApiData<{ items: CartItem[]; summary: CartSummary }>(
    response,
    "Failed to load authoritative cart from server.",
  );
}

// Only explicit additions count. Hydration, merges and quantity updates
// also persist snapshots, so writeLocalCart itself must stay event-free.
export function addToLocalCart(
  additions: CartItem[],
  current = readLocalCart(),
): CartSnapshot {
  const items = additions.reduce(upsertLocalCartItem, current);
  writeLocalCart(items);
  for (const item of additions) {
    trackAddToCart(item.productId, item.unitPrice, item.quantity);
  }
  return { items, summary: computeCartSummary(items) };
}

export async function createCartItemOnServer(
  productId: string,
  quantity = 1,
  variantId?: string | null,
): Promise<CartItem> {
  const response = await fetch("/api/cart", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId,
      quantity,
      ...(variantId ? { variantId } : {}),
    }),
    cache: "no-store",
  });

  const item = await readApiData<CartItem>(response, "Failed to add item to cart.");
  // The returned quantity includes units already in the cart.
  trackAddToCart(item.productId, item.unitPrice, quantity);
  return item;
}

export async function addToCartOnServer(
  productId: string,
  quantity = 1,
  variantId?: string | null,
): Promise<CartItem> {
  return createCartItemOnServer(productId, quantity, variantId);
}

export async function syncCartToServer(localItems: CartItem[]): Promise<CartSnapshot> {
  const response = await fetch("/api/cart", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: localItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        ...(item.variantId ? { variantId: item.variantId } : {}),
      })),
    }),
    cache: "no-store",
  });

  return readApiData<CartSnapshot>(response, "Failed to sync cart with server.");
}

export async function updateCartItemOnServer(
  itemId: string,
  quantity: number,
): Promise<CartItem> {
  const response = await fetch(`/api/cart/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quantity }),
    cache: "no-store",
  });

  return readApiData<CartItem>(response, "Failed to update cart item.");
}

export async function removeCartItemOnServer(itemId: string): Promise<{ id: string }> {
  const response = await fetch(`/api/cart/${itemId}`, {
    method: "DELETE",
    cache: "no-store",
  });

  return readApiData<{ id: string }>(response, "Failed to remove cart item.");
}

/**
 * Merge guest cart items into the authenticated user's server cart.
 *
 * Calls `POST /api/cart/merge` which adds guest quantities to existing
 * server rows (unlike sync which skips duplicates). Used by StoreHydrator
 * at login time.
 */
export async function mergeGuestCartToServer(
  localItems: CartItem[],
): Promise<CartSnapshot> {
  const response = await fetch("/api/cart/merge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: localItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        ...(item.variantId ? { variantId: item.variantId } : {}),
      })),
    }),
    cache: "no-store",
  });

  return readApiData<CartSnapshot>(response, "Failed to merge guest cart.");
}
