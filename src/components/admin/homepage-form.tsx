"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Trash2 } from "lucide-react";
import { HOME_DEALS_MAX, HOME_TEXT, HOME_TEXT_MAX, homePhoto, homeText, type HomePhotoKey, type HomeSettings, type HomeTextKey } from "@/content/home";
import { formatPrice } from "@/lib/utils";
import { settingsUpdateSchema } from "@/modules/settings/settings.validation";
import { apiClient } from "@/services/api-client";
import { ImagePreview } from "./image-preview";
import { ImageUploadButton } from "./image-upload-button";
import { Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea, buttonClass, describedBy } from "./ui";
import { zodIssuesToErrors, type FieldErrors } from "./use-api-error";
import { useSave } from "./use-save";

export interface HomepageItem {
  id: string;
  name: string;
  price: number;
  image: string | null;
}

/** True when the picture's corners are see-through, as in a cut-out PNG. */
async function hasClearCorners(file: File): Promise<boolean> {
  try {
    const picture = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const pen = canvas.getContext("2d");
    if (!pen) return false;
    pen.drawImage(picture, 0, 0, 40, 40);
    return [[1, 1], [38, 1], [1, 38], [38, 38]].filter(([x, y]) => pen.getImageData(x, y, 1, 1).data[3] < 40).length >= 3;
  } catch {
    return false;
  }
}

export function HomepageForm({ home, deals, chosenDeals, wheel }: { home: HomeSettings; deals: HomepageItem[]; chosenDeals: string[]; wheel: HomepageItem[] }) {
  const { save, saving } = useSave();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [text, setText] = useState(() => homeText(home));
  const [photos, setPhotos] = useState(home.photos);
  const [heroCutout, setHeroCutout] = useState(home.heroCutout);
  const [dealIds, setDealIds] = useState(chosenDeals);
  const problems = Object.keys(errors).length;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    // The original wording is saved as "nothing", so it stays the original.
    const changed = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim() === HOME_TEXT[k as HomeTextKey] ? "" : v.trim()]));
    const input = { home: { text: changed, photos, heroCutout, dealIds } };
    const checked = settingsUpdateSchema.safeParse(input);
    const wrong = checked.success ? {} : zodIssuesToErrors(checked.error.issues);
    setErrors(wrong);
    const first = Object.keys(wrong)[0];
    if (first) return document.getElementById(first.split(".").at(-1) ?? "")?.focus();
    await save(() => apiClient.patch("/admin/settings", input), "Homepage saved. It is live now.");
  }

  const field = (key: HomeTextKey, label: string, { hint, long = false, className }: { hint?: string; long?: boolean; className?: string } = {}) => {
    const error = errors[`home.text.${key}`];
    const props = {
      id: key,
      value: text[key],
      maxLength: HOME_TEXT_MAX[key],
      placeholder: HOME_TEXT[key],
      invalid: !!error,
      "aria-describedby": describedBy(key, error, !!hint),
      onChange: (e: { target: { value: string } }) => setText((t) => ({ ...t, [key]: e.target.value })),
    };
    return (
      <Field
        id={key}
        label={label}
        error={error}
        hint={hint}
        className={className}
        aside={
          <span className="text-xs text-neutral-500 tabular-nums">
            {text[key].length}/{HOME_TEXT_MAX[key]}
          </span>
        }
      >
        {long ? <Textarea rows={2} {...props} /> : <Input {...props} />}
      </Field>
    );
  };

  const photo = (key: HomePhotoKey, label: string, hint: string) => (
    <div className="flex gap-4 md:col-span-2">
      <ImagePreview url={homePhoto({ ...home, photos }, key).src} alt={`${label} now`} className="aspect-4/3 w-32 shrink-0 self-start sm:w-52 [&_img]:object-contain" />
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium text-neutral-900">{label}</p>
        <p className="text-xs text-neutral-500">{hint}</p>
        <div className="flex flex-wrap gap-2">
          <ImageUploadButton
            label="Change photo"
            onUploaded={async (url, file) => {
              setPhotos((p) => ({ ...p, [key]: url }));
              if (key === "hero") setHeroCutout(await hasClearCorners(file));
            }}
          />
          {photos[key] ? (
            <Button variant="ghost" size="sm" onClick={() => setPhotos((p) => ({ ...p, [key]: "" }))}>
              Use the original photo
            </Button>
          ) : null}
        </div>
        {errors[`home.photos.${key}`] ? <p className="text-xs font-medium text-red-700">{errors[`home.photos.${key}`]}</p> : null}
      </div>
    </div>
  );

  const picked = dealIds.flatMap((id) => deals.find((d) => d.id === id) ?? []);
  const move = (i: number, by: -1 | 1) => {
    const next = picked.map((d) => d.id);
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDealIds(next);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <p className="text-sm text-neutral-600">The boxes are in the same order as the page. Empty a box to go back to the original words.</p>

      <Card>
        <CardHeader title="1. Top of the page" description="The first thing people see." />
        <CardBody className="grid gap-4 md:grid-cols-2">
          {photo("hero", "Big photo", "Best: a PNG with no background, so the food floats. A normal photo works too and gets round corners.")}
          {field("heroLine1", "Big heading, first line", { hint: "One short word looks best." })}
          {field("heroLine2", "Big heading, second line", { hint: "Two short words look best." })}
          {field("heroText", "Short text", { long: true, className: "md:col-span-2" })}
          {field("heroButton", "Button")}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="2. Spinning wheel"
          description="Shows the items with a star in Menu items. Press an item's star there to add it or take it off."
          actions={
            <Link href="/admin/products" className={buttonClass("outline", "sm")}>
              Open menu items
            </Link>
          }
        />
        <CardBody>
          {wheel.length ? (
            <ul className="flex flex-wrap gap-3">
              {wheel.map((d) => (
                <li key={d.id} className="w-24 text-center text-xs text-neutral-600">
                  <ImagePreview url={d.image ?? ""} className="mb-1.5 aspect-square w-full" />
                  {d.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">No item has a star yet, so the wheel is hidden.</p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="3. Moving slogan" description="Two lines that slide past each other." />
        <CardBody className="grid gap-4 md:grid-cols-2">
          {field("sloganTop", "First line")}
          {field("sloganBottom", "Second line")}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="4. Full-width photo" />
        <CardBody className="grid gap-4 md:grid-cols-2">
          {photo("sauce", "Photo", "A wide, large photo looks best. The bottom gets darker so the words can be read.")}
          {field("sauceTitle", "Heading")}
          {field("sauceText", "Short text", { long: true, className: "md:col-span-2" })}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="5. Deals" description={`Up to ${HOME_DEALS_MAX}. Names, prices and photos come from Menu items.`} />
        <CardBody className="space-y-4">
          {field("dealsTitle", "Heading")}
          {deals.length === 0 ? (
            <p className="text-sm text-neutral-600">There is nothing in the Deals section of the menu, so this part is hidden.</p>
          ) : (
            <>
              <ol className="divide-y divide-neutral-200 rounded-md border border-neutral-200">
                {picked.map((d, i) => (
                  <li key={d.id} className="flex items-center gap-3 p-3">
                    <ImagePreview url={d.image ?? ""} className="size-12 shrink-0" />
                    <p className="min-w-0 flex-1 text-sm font-medium text-neutral-900">
                      {d.name}
                      <span className="block font-normal text-neutral-600 tabular-nums">{formatPrice(d.price)}</span>
                    </p>
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${d.name} up`}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="sm" disabled={i === picked.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${d.name} down`}>
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="sm" disabled={picked.length === 1} onClick={() => setDealIds(picked.filter((x) => x.id !== d.id).map((x) => x.id))} aria-label={`Take ${d.name} off the homepage`}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
              {errors["home.dealIds"] ? <p className="text-xs font-medium text-red-700">{errors["home.dealIds"]}</p> : null}
              {picked.length < HOME_DEALS_MAX && picked.length < deals.length ? (
                <Field id="addDeal" label="Add a deal">
                  <Select id="addDeal" value="" onChange={(e) => setDealIds([...picked.map((d) => d.id), e.target.value])}>
                    <option value="" disabled>
                      Choose a deal
                    </option>
                    {deals
                      .filter((d) => !dealIds.includes(d.id))
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}, {formatPrice(d.price)}
                        </option>
                      ))}
                  </Select>
                </Field>
              ) : null}
            </>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="6. How to order" description="The yellow part. Pickup times beside it come from your opening hours." />
        <CardBody className="grid gap-4 md:grid-cols-2">
          {field("stepsTitle", "Heading", { className: "md:col-span-2" })}
          {field("step1Title", "Step 1")}
          {field("step1Text", "Step 1 text")}
          {field("step2Title", "Step 2")}
          {field("step2Text", "Step 2 text")}
          {field("step3Title", "Step 3")}
          {field("step3Text", "Step 3 text")}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="7. Review and visit us" description="Address, phone and opening hours in this part come from Settings." />
        <CardBody className="grid gap-4 md:grid-cols-2">
          {photo("visit", "Photo", "A tall photo looks best.")}
          {field("review", "Customer review", { long: true, className: "md:col-span-2", hint: "Copy a real review from your Google page. The quote marks are added for you." })}
          {field("ratingScore", "Google rating", { hint: "From 1 to 5, as Google shows it, e.g. 4.8." })}
          {field("ratingCount", "Number of Google reviews")}
          {field("ratingDate", "When you checked it", { hint: "e.g. December 2026" })}
          {field("visitTitle", "Heading above the address")}
        </CardBody>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {problems ? (
          <p role="alert" className="w-full text-sm font-medium text-red-700 sm:mr-auto sm:w-auto">
            Not saved. Fix the boxes marked in red.
          </p>
        ) : null}
        <a href="/" target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "md", "max-sm:flex-1")}>
          <ExternalLink className="size-4" aria-hidden="true" />
          See homepage<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <Button type="submit" loading={saving} className="max-sm:flex-1">
          {saving ? "Saving…" : "Save homepage"}
        </Button>
      </div>
    </form>
  );
}
