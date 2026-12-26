import { CartProvider } from "@/components/cart/cart-context";
import { CartDrawerProvider } from "@/components/cart/cart-drawer";

/** Switched off for now (see redirects in next.config.mjs). The cart loads only on the pages that need it. */
export default function CartLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <CartDrawerProvider>{children}</CartDrawerProvider>
    </CartProvider>
  );
}
