import { Schema, model, models, type Model, type Types } from "mongoose";

/**
 * Uploaded image stored in MongoDB, served from /api/v1/media/:id.
 * Keeping images in the database means uploads work on serverless hosting
 * (Netlify) without a separate storage account. Images are resized and
 * converted to WebP on upload, so each document stays small.
 */
export interface MediaDoc {
  _id: Types.ObjectId;
  data: Buffer;
  contentType: string;
  size: number;
  width: number | null;
  height: number | null;
  originalName: string;
  createdAt: Date;
  updatedAt: Date;
}

const mediaSchema = new Schema<MediaDoc>(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true, maxlength: 60 },
    size: { type: Number, required: true, min: 0 },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    originalName: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true, collection: "media" },
);

export const MediaModel: Model<MediaDoc> = (models.Media as Model<MediaDoc>) || model<MediaDoc>("Media", mediaSchema);
