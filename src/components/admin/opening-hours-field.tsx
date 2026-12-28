"use client";

import type { OpeningDay } from "@/modules/settings/settings.types";
import { Button, Checkbox, Input } from "./ui";
import type { FieldErrors } from "./use-api-error";

export interface HoursRow {
  closed: boolean;
  /** "HH:MM", as time inputs use it. */
  open: string;
  close: string;
}

const DAY = 24 * 60;
/** Monday first; the numbers are the places in `openingHours`, where 0 is Sunday. */
const DAYS = [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]] as const;

const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutes = (t: string) => (/^\d{2}:\d{2}/.test(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : NaN);

export const toHoursRows = (days: OpeningDay[]): HoursRow[] => days.map((d) => ({ closed: d.closed, open: clock(d.open), close: clock(d.close) }));

/** A closing time at or before the opening time is after midnight. */
export function fromHoursRows(rows: HoursRow[]): OpeningDay[] {
  return rows.map((r) => {
    const [open, close] = [minutes(r.open), minutes(r.close)];
    return { closed: r.closed, open, close: close <= open ? close + DAY : close };
  });
}

export function OpeningHoursField({ rows, onChange, errors }: { rows: HoursRow[]; onChange: (rows: HoursRow[]) => void; errors: FieldErrors }) {
  const set = (i: number, patch: Partial<HoursRow>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <div>
      <ul className="divide-y divide-neutral-200">
        {DAYS.map(([i, name]) => {
          const row = rows[i];
          const openError = errors[`openingHours.${i}.open`];
          const closeError = errors[`openingHours.${i}.close`];
          const problem = row.closed ? undefined : (openError ?? closeError);
          const late = !row.closed && minutes(row.close) <= minutes(row.open);
          return (
            <li key={i} className="grid items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[9rem_1fr]">
              <Checkbox id={`open-${i}`} label={name} checked={!row.closed} onChange={(e) => set(i, { closed: !e.target.checked })} />
              {row.closed ? (
                <p className="text-sm text-neutral-600">Closed</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                  <div className="flex w-full max-w-80 items-center gap-2 *:[input]:min-w-0 *:[input]:flex-1">
                    <Input type="time" aria-label={`${name}, opens at`} aria-describedby={problem ? `hours-${i}-error` : undefined} invalid={!!openError} value={row.open} onChange={(e) => set(i, { open: e.target.value })} />
                    <span>to</span>
                    <Input type="time" aria-label={`${name}, closes at`} aria-describedby={problem ? `hours-${i}-error` : undefined} invalid={!!closeError} value={row.close} onChange={(e) => set(i, { close: e.target.value })} />
                  </div>
                  {late ? <span>the next day</span> : null}
                </div>
              )}
              {problem ? <p id={`hours-${i}-error`} className="text-xs font-medium text-red-700 sm:col-start-2">{problem}</p> : null}
            </li>
          );
        })}
      </ul>
      <Button variant="outline" size="sm" className="mt-3" disabled={rows[1].closed} onClick={() => onChange(rows.map(() => ({ ...rows[1] })))}>
        Use Monday&apos;s hours for every day
      </Button>
    </div>
  );
}
