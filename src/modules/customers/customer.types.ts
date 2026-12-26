import { z } from "zod";

/**
 * A customer is derived from orders (no separate collection), grouped by the
 * phone number as entered at checkout. `totalSpent` follows the dashboard
 * revenue definition (delivered or paid, excluding cancelled/returned/refunded).
 */
export interface CustomerDTO {
  phone: string;
  /** Name / email / city from the customer's most recent order. */
  name: string;
  email: string;
  city: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

export const customerQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CustomerQuery = z.input<typeof customerQuerySchema>;
