"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { apiClient } from "@/services/api-client";
import { useToast } from "./toast";
import { Button } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

/** Emails a 50% customer that their piece is ready, with the balance and payment accounts. */
export function BalanceReminderButton({ orderId, balance }: { orderId: string; balance: string }) {
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      const { data } = await apiClient.post<{ result: "sent" | "skipped" | "failed" }>(`/admin/orders/${orderId}/balance-reminder`);
      if (data.result === "sent") toast.success(`Balance reminder (${balance}) emailed to the customer.`);
      else if (data.result === "skipped") toast.error("Email is not set up on the server, so nothing was sent. Send the reminder on WhatsApp instead.");
      else toast.error("The email could not be sent. Please try again or message the customer on WhatsApp.");
    } catch (error) {
      handleError(error, "Could not send the reminder.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Button variant="outline" className="w-full" loading={sending} onClick={send}>
      <Mail className="size-4" aria-hidden="true" />
      Email balance reminder ({balance})
    </Button>
  );
}
