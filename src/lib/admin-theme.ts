import { cookies } from "next/headers";
import { ADMIN_THEME_COOKIE, type AdminTheme } from "./admin-theme-shared";

/** The admin's saved colour mode (dark by default). Server only. */
export async function getAdminTheme(): Promise<AdminTheme> {
  const value = (await cookies()).get(ADMIN_THEME_COOKIE)?.value;
  return value === "light" ? "light" : "dark";
}
