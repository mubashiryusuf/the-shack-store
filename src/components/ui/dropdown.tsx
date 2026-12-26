"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { controlClasses, controlStateClasses } from "./field";

export interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownProps {
  id?: string;
  name: string;
  options: DropdownOption[];
  defaultValue?: string;
  /** Which edge of the trigger the panel lines up with. */
  align?: "start" | "end";
  /** Show a filter box once the list is longer than this. */
  searchThreshold?: number;
  /** Submit the parent form after a selection. */
  autoSubmit?: boolean;
  className?: string;
}

/**
 * Styled listbox that replaces a native <select>. The value travels in a hidden input,
 * so it posts with the parent form exactly like a select would.
 */
export function Dropdown({
  id,
  name,
  options,
  defaultValue = "",
  align = "start",
  searchThreshold = 8,
  autoSubmit,
  className,
}: DropdownProps) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const listId = `${baseId}-list`;

  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", at: 0 });

  const searchable = options.length > searchThreshold;
  const selected = options.find((o) => o.value === value) ?? options[0];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  function openList() {
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }

  function choose(option: DropdownOption) {
    close();
    if (option.value === value) return;
    setValue(option.value);
    if (autoSubmit) {
      // Let the hidden input pick up the new value before the form serialises.
      requestAnimationFrame(() => inputRef.current?.form?.requestSubmit());
    }
  }

  // Focus the panel when it opens; close it on outside clicks or when the page scrolls
  // (otherwise it would float over the sticky header).
  useEffect(() => {
    if (!open) return;
    (searchable ? searchRef.current : listRef.current)?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open, searchable]);

  // Keep the highlighted option in view by scrolling the list only, never the page.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!open || !list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [active, open]);

  function onTriggerKey(e: React.KeyboardEvent) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openList();
    }
  }

  function onListKey(e: React.KeyboardEvent) {
    const last = visible.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(last);
        break;
      case "Enter":
        e.preventDefault();
        if (visible[active]) choose(visible[active]);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        // Type-ahead when there is no filter box to type into.
        if (!searchable && e.key.length === 1) {
          const now = Date.now();
          const t = typeahead.current;
          t.text = now - t.at < 600 ? t.text + e.key.toLowerCase() : e.key.toLowerCase();
          t.at = now;
          const hit = visible.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
          if (hit >= 0) setActive(hit);
        }
    }
  }

  const activeId = visible[active] ? `${baseId}-opt-${active}` : undefined;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <input ref={inputRef} type="hidden" name={name} value={value} />

      <button
        ref={triggerRef}
        id={baseId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onTriggerKey}
        className={cn(
          controlClasses,
          controlStateClasses(),
          "group flex h-12 items-center justify-between gap-3 pr-3 text-left",
          open && "border-gold-400 ring-2 ring-gold-400/25",
        )}
      >
        <span className="truncate font-medium">{selected?.label}</span>
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-lg bg-ink-850 text-silver-400 transition-all duration-300 ease-luxe group-hover:text-gold-400",
            open && "rotate-180 bg-gold-400/15 text-gold-400",
          )}
        >
          <ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </span>
      </button>

      <div
        className={cn(
          "absolute top-full z-30 mt-2 w-full min-w-[15rem] overflow-hidden rounded-2xl border border-ink-600 bg-ink-950/95 shadow-[0_24px_60px_-20px_rgba(23,20,15,0.35)] backdrop-blur-xl transition duration-200 ease-luxe",
          align === "end" ? "right-0 origin-top-right" : "left-0 origin-top-left",
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-[0.98] opacity-0",
        )}
      >
        {searchable ? (
          <div className="relative border-b border-ink-700 p-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-silver-500"
              strokeWidth={1.5}
            />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label="Filter options"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={activeId}
              autoComplete="off"
              tabIndex={open ? 0 : -1}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onListKey}
              placeholder="Search…"
              className="h-10 w-full rounded-xl bg-ink-850 pl-9 pr-3 text-sm text-silver-50 placeholder:text-silver-500 focus:outline-none focus:ring-2 focus:ring-gold-400/25"
            />
          </div>
        ) : null}

        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={baseId}
          aria-activedescendant={searchable ? undefined : activeId}
          tabIndex={-1}
          onKeyDown={searchable ? undefined : onListKey}
          className="max-h-72 overflow-y-auto overscroll-contain p-1.5 focus:outline-none"
        >
          {visible.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-silver-500">No matches</li>
          ) : (
            visible.map((o, i) => {
              const isSelected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${baseId}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onPointerMove={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-150",
                    i === active ? "bg-ink-850 text-silver-50" : "text-silver-300",
                    isSelected && "font-medium text-gold-400",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 shrink-0 rounded-full transition-colors",
                        isSelected ? "bg-gold-400" : i === active ? "bg-silver-500" : "bg-ink-600",
                      )}
                    />
                    {o.label}
                  </span>
                  {isSelected ? (
                    <Check aria-hidden="true" className="size-4 shrink-0 text-gold-400" strokeWidth={2} />
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
