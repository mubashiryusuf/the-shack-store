import { connectToDatabase } from "@/lib/mongodb";
import { isDuplicateKeyError } from "@/lib/db-errors";
import { NewsletterSubscriberModel, type NewsletterSubscriberDoc } from "./newsletter.model";

/** Insert the email if it is not subscribed yet. Idempotent and race-safe. */
export async function upsertSubscriber(email: string, source: string): Promise<void> {
  await connectToDatabase();
  try {
    await NewsletterSubscriberModel.updateOne({ email }, { $setOnInsert: { email, source } }, { upsert: true });
  } catch (error) {
    // Two concurrent upserts for the same email: the other one inserted it.
    if (!isDuplicateKeyError(error)) throw error;
  }
}

export async function findSubscribers(options: { skip: number; limit: number }): Promise<NewsletterSubscriberDoc[]> {
  await connectToDatabase();
  return NewsletterSubscriberModel.find()
    .sort({ createdAt: -1, _id: -1 })
    .skip(options.skip)
    .limit(options.limit)
    .lean<NewsletterSubscriberDoc[]>();
}

export async function countSubscribers(): Promise<number> {
  await connectToDatabase();
  return NewsletterSubscriberModel.countDocuments();
}
