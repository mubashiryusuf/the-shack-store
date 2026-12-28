"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BUSINESS } from "@/content/business";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { formatPickup } from "@/modules/pickups/pickup.rules";
import { ORDER_TYPE_LABELS, PAY_METHOD_LABELS, type PickupDTO } from "@/modules/pickups/pickup.types";

const PX_PER_MM = 96 / 25.4;

function Row({ label, value, strong = false }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={strong ? "bill-row bill-total" : "bill-row"}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** The customer's bill, drawn for an 80mm roll. Plain black on white: thermal printers have no greys. */
function Bill({ order }: { order: PickupDTO }) {
  const info = useStoreInfo();
  const back = order.cashReceived !== null ? order.cashReceived - order.total : 0;
  return (
    <>
      <h1>{BUSINESS.name}</h1>
      <p className="bill-center">
        {info.address}
        <br />
        {info.phone}
      </p>
      <p className="bill-number">{order.reference}</p>
      <p className="bill-center bill-strong">{ORDER_TYPE_LABELS[order.type]}</p>
      <hr />
      <Row label="Ordered" value={formatDateTime(order.createdAt)} />
      <Row label={order.type === "delivery" ? "For" : "Collect"} value={formatPickup(order.date, order.time, "short")} />
      <Row label="Customer" value={order.name} />
      {order.phone ? <Row label="Phone" value={order.phone} /> : null}
      {order.address ? <p>Address: {order.address}</p> : null}
      <hr />
      {order.items.map((i) => (
        <Row key={i.name} label={`${i.qty} x ${i.name}`} value={formatPrice(i.price * i.qty)} />
      ))}
      {order.notes ? <p className="bill-strong">Note: {order.notes}</p> : null}
      <hr />
      {order.discount > 0 ? (
        <>
          <Row label="Subtotal" value={formatPrice(order.subtotal)} />
          <Row label={order.discountLabel === "Discount" ? "Discount" : `Discount (${order.discountLabel})`} value={`- ${formatPrice(order.discount)}`} />
        </>
      ) : null}
      {order.type === "delivery" ? <Row label="Delivery" value="Free" /> : null}
      <Row strong label="Total" value={formatPrice(order.total)} />
      {order.paid ? <Row label="Paid" value={order.payMethod ? PAY_METHOD_LABELS[order.payMethod] : "Yes"} /> : <p className="bill-center bill-strong">NOT PAID YET</p>}
      {back > 0 ? (
        <>
          <Row label="Cash received" value={formatPrice(order.cashReceived ?? 0)} />
          <Row label="Change" value={formatPrice(back)} />
        </>
      ) : null}
      <hr />
      <p className="bill-center">Thank you! {BUSINESS.tagline}.</p>
    </>
  );
}

function PrintJob({ order, onDone }: { order: PickupDTO; onDone: () => void }) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The paper is a roll, so the page is made exactly as long as the bill.
    const page = document.createElement("style");
    page.textContent = `@page { size: 80mm ${Math.ceil((sheet.current?.offsetHeight ?? 600) / PX_PER_MM) + 4}mm; margin: 0 }`;
    document.head.append(page);
    window.addEventListener("afterprint", onDone);
    const timer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", onDone);
      page.remove();
    };
  }, [onDone]);
  return createPortal(
    <div ref={sheet} className="bill-sheet" aria-hidden="true">
      <Bill order={order} />
    </div>,
    document.body,
  );
}

/** `printBill(order)` opens the browser's print window with just the bill. Render `billSheet` somewhere on the page. */
export function useBillPrinter(): { printBill: (order: PickupDTO) => void; billSheet: ReactNode } {
  const [job, setJob] = useState<{ order: PickupDTO; n: number } | null>(null);
  const done = useCallback(() => setJob(null), []);
  const printBill = useCallback((order: PickupDTO) => setJob((j) => ({ order, n: (j?.n ?? 0) + 1 })), []);
  return { printBill, billSheet: job ? <PrintJob key={job.n} order={job.order} onDone={done} /> : null };
}
