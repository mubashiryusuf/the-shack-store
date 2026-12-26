import { Schema, model, models, type Model, type Types } from "mongoose";
import { z } from "zod";

export interface NewsletterSubscriberDoc {
  _id: Types.ObjectId;
  email: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const subscriberSchema = new Schema<NewsletterSubscriberDoc>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    source: { type: String, default: "website", maxlength: 40 },
  },
  { timestamps: true, collection: "newsletterSubscribers" },
);
subscriberSchema.index({ email: 1 }, { unique: true });

export const NewsletterSubscriberModel: Model<NewsletterSubscriberDoc> =
  (models.NewsletterSubscriber as Model<NewsletterSubscriberDoc>) ||
  model<NewsletterSubscriberDoc>("NewsletterSubscriber", subscriberSchema);

export const subscribeSchema = z.object({
  email: z.email("Enter a valid email address").max(200).transform((v) => v.trim().toLowerCase()),
});

export interface NewsletterSubscriberDTO {
  id: string;
  email: string;
  createdAt: string;
}
