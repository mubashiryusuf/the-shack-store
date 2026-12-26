import { skipFor, toPaginated } from "@/lib/pagination";
import { escapeRegex } from "@/lib/utils";
import { parseOrThrow } from "@/lib/validations";
import type { Paginated } from "@/types/common";
import { aggregateCustomers } from "./customer.repository";
import { customerQuerySchema, type CustomerDTO } from "./customer.types";

export async function listCustomers(query: unknown): Promise<Paginated<CustomerDTO>> {
  const q = parseOrThrow(customerQuerySchema, query ?? {});
  const { rows, total } = await aggregateCustomers({
    search: q.search ? new RegExp(escapeRegex(q.search), "i") : undefined,
    skip: skipFor(q.page, q.limit),
    limit: q.limit,
  });
  const items: CustomerDTO[] = rows.map((r) => ({
    phone: r._id,
    name: r.name,
    email: r.email ?? "",
    city: r.city ?? "",
    orderCount: r.orderCount,
    totalSpent: r.totalSpent,
    lastOrderAt: new Date(r.lastOrderAt).toISOString(),
  }));
  return toPaginated(items, total, q.page, q.limit);
}
