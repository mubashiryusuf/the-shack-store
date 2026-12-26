import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireCustomerApi } from "@/lib/customer-session";
import { updateCustomerProfile } from "@/modules/accounts/account.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in customer's profile. */
export const GET = withErrorHandling(async (request: Request) => ok(await requireCustomerApi(request)));

/** Update name, phone and the saved delivery address. */
export const PATCH = withErrorHandling(async (request: Request) => {
  const customer = await requireCustomerApi(request);
  return ok(await updateCustomerProfile(customer.id, await readJson(request)));
});
