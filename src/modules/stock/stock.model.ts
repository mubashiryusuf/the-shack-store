import { Schema, model, models, type Model, type Types } from "mongoose";
import { MOVE_TYPES, STOCK_UNITS, type MoveType, type RecipeLine, type StockUnit } from "./stock.types";

export interface StockItemDoc {
  _id: Types.ObjectId;
  name: string;
  unit: StockUnit;
  qty: number;
  lowAt: number;
  unitCost: number | null;
  isArchived: boolean;
}

const itemSchema = new Schema<StockItemDoc>(
  {
    name: { type: String, required: true, maxlength: 60 },
    unit: { type: String, enum: STOCK_UNITS, required: true },
    qty: { type: Number, default: 0 },
    lowAt: { type: Number, default: 0, min: 0 },
    unitCost: { type: Number, default: null },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "stockItems" },
);

export interface StockMoveDoc {
  _id: Types.ObjectId;
  itemId: Types.ObjectId;
  itemName: string;
  type: MoveType;
  qty: number;
  cost: number;
  supplier: string;
  /** Paid with cash from the drawer, so the day's closing expects less. */
  fromDrawer: boolean;
  note: string;
  /** Trading day. */
  date: string;
  createdAt: Date;
}

const moveSchema = new Schema<StockMoveDoc>(
  {
    itemId: { type: Schema.Types.ObjectId, required: true },
    itemName: { type: String, required: true },
    type: { type: String, enum: MOVE_TYPES, required: true },
    qty: { type: Number, required: true },
    cost: { type: Number, default: 0, min: 0 },
    supplier: { type: String, default: "", maxlength: 80 },
    fromDrawer: { type: Boolean, default: false },
    note: { type: String, default: "", maxlength: 200 },
    date: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "stockMoves" },
);
moveSchema.index({ itemId: 1, createdAt: -1 });
moveSchema.index({ type: 1, date: 1 });

/** _id is the dish key, see `basketKey()`. */
export interface RecipeDoc {
  _id: string;
  lines: RecipeLine[];
}
const recipeSchema = new Schema<RecipeDoc>(
  { _id: { type: String, required: true }, lines: { type: [new Schema<RecipeLine>({ itemId: { type: String, required: true }, qty: { type: Number, required: true, min: 0 } }, { _id: false })], default: [] } },
  { collection: "recipes" },
);

export const StockItemModel: Model<StockItemDoc> = (models.StockItem as Model<StockItemDoc>) || model<StockItemDoc>("StockItem", itemSchema);
export const StockMoveModel: Model<StockMoveDoc> = (models.StockMove as Model<StockMoveDoc>) || model<StockMoveDoc>("StockMove", moveSchema);
export const RecipeModel: Model<RecipeDoc> = (models.Recipe as Model<RecipeDoc>) || model<RecipeDoc>("Recipe", recipeSchema);
