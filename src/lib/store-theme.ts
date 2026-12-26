/** Storefront colour mode, kept in a cookie so the server renders the right one without a flash. Dark unless chosen. */
export type StoreTheme = "dark" | "light";
export const STORE_THEME_COOKIE = "shack-theme";
/** Colour of the browser's own bars. */
export const THEME_BAR: Record<StoreTheme, string> = { dark: "#0e0720", light: "#fffaf1" };
export const parseStoreTheme = (value: string | undefined): StoreTheme => (value === "light" ? "light" : "dark");
