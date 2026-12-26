"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button, Input } from "./ui";
import type { FieldErrors } from "./use-api-error";

export interface LabelValueRow {
  key: string;
  label: string;
  value: string;
}

/** Editable list of label/value pairs (product attributes and specifications). */
export function LabelValueEditor({
  name,
  rows,
  onChange,
  errors,
  newKey,
  addLabel,
  labelPlaceholder,
  valuePlaceholder,
  max = 40,
}: {
  name: "attributes" | "specifications";
  rows: LabelValueRow[];
  onChange: (rows: LabelValueRow[]) => void;
  errors: FieldErrors;
  newKey: () => string;
  addLabel: string;
  labelPlaceholder: string;
  valuePlaceholder: string;
  max?: number;
}) {
  function update(index: number, patch: Partial<LabelValueRow>) {
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-3">
      {rows.length > 0 ? (
        <div className="hidden grid-cols-[1fr_2fr_auto] gap-3 text-xs font-medium text-neutral-500 sm:grid" aria-hidden="true">
          <span>Label</span>
          <span>Value</span>
          <span className="w-8" />
        </div>
      ) : null}
      {rows.map((row, i) => {
        const labelErr = errors[`${name}.${i}.label`];
        const valueErr = errors[`${name}.${i}.value`];
        return (
          <div key={row.key} className="grid grid-cols-1 gap-2 rounded-md border border-neutral-200 p-3 sm:grid-cols-[1fr_2fr_auto] sm:gap-3 sm:border-0 sm:p-0">
            <div>
              <label htmlFor={`${name}-${i}-label`} className="sr-only">
                {name === "attributes" ? "Attribute" : "Specification"} {i + 1} label
              </label>
              <Input
                id={`${name}-${i}-label`}
                value={row.label}
                maxLength={80}
                placeholder={labelPlaceholder}
                invalid={!!labelErr}
                aria-describedby={labelErr ? `${name}-${i}-label-error` : undefined}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              {labelErr ? (
                <p id={`${name}-${i}-label-error`} className="mt-1 text-xs font-medium text-red-700">
                  {labelErr}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor={`${name}-${i}-value`} className="sr-only">
                {name === "attributes" ? "Attribute" : "Specification"} {i + 1} value
              </label>
              <Input
                id={`${name}-${i}-value`}
                value={row.value}
                maxLength={1000}
                placeholder={valuePlaceholder}
                invalid={!!valueErr}
                aria-describedby={valueErr ? `${name}-${i}-value-error` : undefined}
                onChange={(e) => update(i, { value: e.target.value })}
              />
              {valueErr ? (
                <p id={`${name}-${i}-value-error`} className="mt-1 text-xs font-medium text-red-700">
                  {valueErr}
                </p>
              ) : null}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
                className="inline-flex size-10 items-center justify-center rounded-md text-neutral-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                aria-label={`Remove row ${i + 1}${row.label ? ` (${row.label})` : ""}`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
      {errors[name] ? <p className="text-xs font-medium text-red-700" role="alert">{errors[name]}</p> : null}
      <Button
        variant="outline"
        size="sm"
        disabled={rows.length >= max}
        onClick={() => onChange([...rows, { key: newKey(), label: "", value: "" }])}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        {addLabel}
      </Button>
    </div>
  );
}
