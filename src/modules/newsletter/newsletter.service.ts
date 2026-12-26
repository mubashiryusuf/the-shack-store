import { AppError } from "@/lib/errors";
import { skipFor, toPaginated } from "@/lib/pagination";
import { paginationSchema, parseOrThrow } from "@/lib/validations";
import type { Paginated } from "@/types/common";
import { getSettings } from "@/modules/settings/settings.service";
import { subscribeSchema, type NewsletterSubscriberDTO } from "./newsletter.model";
import { countSubscribers, findSubscribers, upsertSubscriber } from "./newsletter.repository";

/** Subscribe an email. Already-subscribed emails succeed silently (no enumeration). */
export async function subscribe(input: unknown): Promise<{ subscribed: true }> {
  const { email } = parseOrThrow(subscribeSchema, input);
  const settings = await getSettings();
  if (!settings.newsletterEnabled) {
    throw new AppError("FORBIDDEN", "Newsletter sign-up is currently unavailable.");
  }
  await upsertSubscriber(email, "website");
  return { subscribed: true };
}

const subscriberQuerySchema = paginationSchema.extend({
  limit: paginationSchema.shape.limit.default(20),
});

export async function listSubscribers(query: unknown): Promise<Paginated<NewsletterSubscriberDTO>> {
  const q = parseOrThrow(subscriberQuerySchema, query ?? {});
  const [docs, total] = await Promise.all([
    findSubscribers({ skip: skipFor(q.page, q.limit), limit: q.limit }),
    countSubscribers(),
  ]);
  const items = docs.map((d) => ({ id: String(d._id), email: d.email, createdAt: new Date(d.createdAt).toISOString() }));
  return toPaginated(items, total, q.page, q.limit);
}
