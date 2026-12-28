import { redirect } from "next/navigation";

/** Orders are added in the point of sale now. */
export default function NewPickupPage() {
  redirect("/admin/pos");
}
