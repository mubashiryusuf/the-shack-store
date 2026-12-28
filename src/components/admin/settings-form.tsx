"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert } from "lucide-react";
import type { SiteSettingsDTO } from "@/modules/settings/settings.types";
import { settingsUpdateSchema } from "@/modules/settings/settings.validation";
import { BUSINESS, HOME_TITLE, ONLINE_CHECKOUT } from "@/content/business";
import { apiClient } from "@/services/api-client";
import { formatPrice } from "@/lib/utils";
import { ImagePreview } from "./image-preview";
import { ImageUploadButton } from "./image-upload-button";
import { OpeningHoursField, fromHoursRows, toHoursRows } from "./opening-hours-field";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Checkbox, Field, Input, Textarea, describedBy } from "./ui";
import { useApiErrorHandler, zodIssuesToErrors, type FieldErrors } from "./use-api-error";

interface ShowcaseRow {
  key: string;
  imageUrl: string;
  alt: string;
  link: string;
}

type TextKey =
  | "storeName"
  | "tagline"
  | "logoUrl"
  | "contactEmail"
  | "contactPhone"
  | "whatsappNumber"
  | "instagramUrl"
  | "facebookUrl"
  | "tiktokUrl"
  | "storeAddress"
  | "locationNote"
  | "mapPosition"
  | "taxLabel"
  | "announcementText"
  | "heroImageUrl"
  | "brandStoryImageUrl"
  | "bankName"
  | "bankAccountTitle"
  | "bankAccountNumber"
  | "bankIban"
  | "bankQrUrl"
  | "easypaisaTitle"
  | "easypaisaNumber"
  | "easypaisaQrUrl"
  | "jazzcashTitle"
  | "jazzcashNumber"
  | "jazzcashQrUrl"
  | "gaMeasurementId"
  | "metaPixelId"
  | "seoTitle"
  | "seoDescription"
  | "googleVerification";

/** Basis points → percent string without float noise (1750 → "17.5"). */
function bpsToPercent(bps: number) {
  return (bps / 100).toString();
}

export function SettingsForm({ settings }: { settings: SiteSettingsDTO }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const seq = useRef(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  const [text, setText] = useState<Record<TextKey, string>>({
    storeName: settings.storeName,
    tagline: settings.tagline,
    logoUrl: settings.logoUrl,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    whatsappNumber: settings.whatsappNumber,
    instagramUrl: settings.instagramUrl,
    facebookUrl: settings.facebookUrl,
    tiktokUrl: settings.tiktokUrl,
    storeAddress: settings.storeAddress,
    locationNote: settings.locationNote,
    mapPosition: settings.mapPosition,
    taxLabel: settings.taxLabel,
    announcementText: settings.announcementText,
    heroImageUrl: settings.heroImageUrl,
    brandStoryImageUrl: settings.brandStoryImageUrl,
    bankName: settings.bankName,
    bankAccountTitle: settings.bankAccountTitle,
    bankAccountNumber: settings.bankAccountNumber,
    bankIban: settings.bankIban,
    bankQrUrl: settings.bankQrUrl,
    easypaisaTitle: settings.easypaisaTitle,
    easypaisaNumber: settings.easypaisaNumber,
    easypaisaQrUrl: settings.easypaisaQrUrl,
    jazzcashTitle: settings.jazzcashTitle,
    jazzcashNumber: settings.jazzcashNumber,
    jazzcashQrUrl: settings.jazzcashQrUrl,
    gaMeasurementId: settings.gaMeasurementId,
    metaPixelId: settings.metaPixelId,
    seoTitle: settings.seoTitle,
    seoDescription: settings.seoDescription,
    googleVerification: settings.googleVerification,
  });
  const [hours, setHours] = useState(() => toHoursRows(settings.openingHours));
  const [hoursConfirmed, setHoursConfirmed] = useState(settings.hoursConfirmed);
  const [bankEnabled, setBankEnabled] = useState(settings.bankEnabled);
  const [easypaisaEnabled, setEasypaisaEnabled] = useState(settings.easypaisaEnabled);
  const [jazzcashEnabled, setJazzcashEnabled] = useState(settings.jazzcashEnabled);
  const [deliveryFee, setDeliveryFee] = useState(String(settings.deliveryFee));
  const [freeThreshold, setFreeThreshold] = useState(settings.freeDeliveryThreshold != null ? String(settings.freeDeliveryThreshold) : "");
  const [taxEnabled, setTaxEnabled] = useState(settings.taxEnabled);
  const [taxPercent, setTaxPercent] = useState(bpsToPercent(settings.taxRateBps));
  const [announcementEnabled, setAnnouncementEnabled] = useState(settings.announcementEnabled);
  const [newsletterEnabled, setNewsletterEnabled] = useState(settings.newsletterEnabled);
  const [showcase, setShowcase] = useState<ShowcaseRow[]>(() =>
    settings.socialShowcase.map((s, i) => ({ key: `init-${i}`, imageUrl: s.imageUrl, alt: s.alt, link: s.link })),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  function t(key: TextKey) {
    return {
      id: key,
      value: text[key],
      invalid: !!errors[key],
      onChange: (e: { target: { value: string } }) => setText((s) => ({ ...s, [key]: e.target.value })),
    };
  }

  function showErrors(next: FieldErrors) {
    setErrors(next);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  function moveShowcase(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= showcase.length) return;
    const next = [...showcase];
    [next[index], next[target]] = [next[target], next[index]];
    setShowcase(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const localErrors: FieldErrors = {};
    const pct = taxPercent.trim() === "" ? 0 : Number(taxPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) localErrors.taxRateBps = "Enter a percentage between 0 and 100";
    else if (Math.abs(pct * 100 - Math.round(pct * 100)) > 1e-6) localErrors.taxRateBps = "Use at most two decimal places";
    const fee = deliveryFee.trim() === "" ? 0 : Number(deliveryFee);
    const threshold = freeThreshold.trim() === "" ? null : Number(freeThreshold);

    const payload = {
      ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim()])),
      openingHours: fromHoursRows(hours),
      hoursConfirmed,
      currency: "PKR" as const,
      deliveryFee: fee,
      freeDeliveryThreshold: threshold,
      taxEnabled,
      taxRateBps: Number.isFinite(pct) ? Math.round(pct * 100) : 0,
      announcementEnabled,
      newsletterEnabled,
      bankEnabled,
      easypaisaEnabled,
      jazzcashEnabled,
      socialShowcase: showcase
        .filter((s) => s.imageUrl.trim() || s.alt.trim() || s.link.trim())
        .map((s) => ({ imageUrl: s.imageUrl.trim(), alt: s.alt.trim(), link: s.link.trim() })),
    };

    const parsed = settingsUpdateSchema.safeParse(payload);
    const zodErrors = parsed.success ? {} : zodIssuesToErrors(parsed.error.issues);
    if (announcementEnabled && !text.announcementText.trim()) localErrors.announcementText = "Enter the announcement text or turn the bar off";
    if (bankEnabled && (text.bankAccountTitle.trim() || text.bankIban.trim() || text.bankAccountNumber.trim())) {
      if (!text.bankAccountTitle.trim()) localErrors.bankAccountTitle = "Enter the account title";
      if (!text.bankIban.trim() && !text.bankAccountNumber.trim()) localErrors.bankIban = "Enter the IBAN or account number";
    }
    if (easypaisaEnabled && Boolean(text.easypaisaTitle.trim()) !== Boolean(text.easypaisaNumber.trim())) {
      localErrors[text.easypaisaTitle.trim() ? "easypaisaNumber" : "easypaisaTitle"] = "Enter both the account title and the number";
    }
    if (jazzcashEnabled && Boolean(text.jazzcashTitle.trim()) !== Boolean(text.jazzcashNumber.trim())) {
      localErrors[text.jazzcashTitle.trim() ? "jazzcashNumber" : "jazzcashTitle"] = "Enter both the account title and the number";
    }
    const all = { ...zodErrors, ...localErrors };
    if (Object.keys(all).length > 0) {
      showErrors(all);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await apiClient.patch<SiteSettingsDTO>("/admin/settings", payload);
      toast.success("Settings saved.");
      router.refresh();
    } catch (error) {
      const fe = handleError(error, "Could not save settings.");
      if (Object.keys(fe).length > 0) showErrors(fe);
    } finally {
      setSaving(false);
    }
  }

  const errorCount = Object.keys(errors).length;
  const showcaseErr = (i: number, f: string) => errors[`socialShowcase.${i}.${f}`];

  const urlField = (key: TextKey, label: string, hint?: ReactNode) => (
    <Field id={key} label={label} error={errors[key]} hint={hint}>
      <Input type="url" inputMode="url" placeholder="https://…" aria-describedby={describedBy(key, errors[key], !!hint)} {...t(key)} />
    </Field>
  );

  /** Payment QR: upload the QR image from your bank / wallet app (Receive money → My QR). */
  const qrField = (key: "bankQrUrl" | "easypaisaQrUrl" | "jazzcashQrUrl", label: string) => (
    <Field id={key} label={label} error={errors[key]} hint="Required to show this account at checkout. Save your QR from the app (Receive money → My QR) and upload it." className="md:col-span-2">
      <div className="flex gap-3">
        <ImagePreview url={text[key]} alt={`${label} preview`} className="size-24 shrink-0 bg-white [&_img]:object-contain" />
        <div className="min-w-0 flex-1 space-y-2">
          <Input type="url" inputMode="url" placeholder="Uploaded automatically, or paste https://…" aria-describedby={describedBy(key, errors[key], true)} {...t(key)} />
          <div className="flex flex-wrap gap-2">
            <ImageUploadButton onUploaded={(url) => setText((v) => ({ ...v, [key]: url }))} label={text[key] ? "Replace QR" : "Upload QR"} />
            {text[key] ? (
              <Button variant="ghost" size="sm" onClick={() => setText((v) => ({ ...v, [key]: "" }))}>
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {errorCount > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>Please fix the highlighted fields before saving.</p>
        </div>
      ) : null}

      <Card>
        <CardHeader title="Restaurant name and logo" />
        <CardBody className="grid gap-4 md:grid-cols-2">
          <Field id="storeName" label="Restaurant name" required error={errors.storeName}>
            <Input maxLength={80} aria-describedby={describedBy("storeName", errors.storeName)} {...t("storeName")} />
          </Field>
          <Field id="tagline" label="Tagline" error={errors.tagline}>
            <Input maxLength={140} {...t("tagline")} />
          </Field>
          <div className="md:col-span-2">
            <div className="flex gap-3">
              <ImagePreview url={text.logoUrl} alt="Logo preview" className="size-16 shrink-0 [&_img]:object-contain" />
              <div className="flex-1">{urlField("logoUrl", "Logo URL", "Optional. Transparent PNG or SVG works best.")}</div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Contact and address" description="Shown on the whole site, on printed bills and to Google." />
        <CardBody className="grid gap-4 md:grid-cols-2">
          <Field id="contactPhone" label="Phone" required error={errors.contactPhone} hint="Shown the way you write it here, e.g. +92 311 6666926.">
            <Input type="tel" inputMode="tel" maxLength={30} aria-describedby={describedBy("contactPhone", errors.contactPhone, true)} {...t("contactPhone")} />
          </Field>
          <Field id="whatsappNumber" label="WhatsApp number" error={errors.whatsappNumber} hint="Orders from the website go to this number. Leave blank to use the phone number.">
            <Input type="tel" inputMode="tel" maxLength={30} aria-describedby={describedBy("whatsappNumber", errors.whatsappNumber, true)} {...t("whatsappNumber")} />
          </Field>
          <Field id="storeAddress" label="Address" required error={errors.storeAddress} hint="With the area and city." className="md:col-span-2">
            <Input maxLength={500} aria-describedby={describedBy("storeAddress", errors.storeAddress, true)} {...t("storeAddress")} />
          </Field>
          <Field id="locationNote" label="How to find it" error={errors.locationNote} hint="Optional, e.g. the building you are in.">
            <Input maxLength={120} aria-describedby={describedBy("locationNote", errors.locationNote, true)} {...t("locationNote")} />
          </Field>
          <Field id="contactEmail" label="Email" error={errors.contactEmail} hint="Optional. Shown on the Terms and Privacy pages.">
            <Input type="email" inputMode="email" maxLength={200} aria-describedby={describedBy("contactEmail", errors.contactEmail, true)} {...t("contactEmail")} />
          </Field>
          <Field
            id="mapPosition"
            label="Position on the map"
            required
            error={errors.mapPosition}
            hint="Only change this if you move. In Google Maps on a computer, right-click your building, click the two numbers to copy them, and paste them here."
            className="md:col-span-2"
          >
            <Input maxLength={2000} aria-describedby={describedBy("mapPosition", errors.mapPosition, true)} {...t("mapPosition")} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Opening hours" description="Pickup times and the open or closed sign on the site follow these. Untick a day you are closed." />
        <CardBody className="space-y-4">
          <OpeningHoursField rows={hours} onChange={setHours} errors={errors} />
          <Checkbox
            id="hoursConfirmed"
            label="These hours are correct"
            description="Tells Google your hours, and takes “Hours can change, so call ahead” off the site."
            checked={hoursConfirmed}
            onChange={(e) => setHoursConfirmed(e.target.checked)}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Social" description="Full profile URLs. Leave blank to hide a link." />
        <CardBody className="grid gap-4 md:grid-cols-3">
          {urlField("instagramUrl", "Instagram")}
          {urlField("facebookUrl", "Facebook")}
          {urlField("tiktokUrl", "TikTok")}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Google search" description="How the homepage shows in Google. Each menu section has its own title and description in Menu sections." />
        <CardBody className="space-y-4">
          <Field id="seoTitle" label="Homepage title" error={errors.seoTitle} hint="About 60 letters fit. Leave blank for the built-in one." aside={<span className="text-xs text-neutral-500 tabular-nums">{text.seoTitle.length}/70</span>}>
            <Input maxLength={70} placeholder={HOME_TITLE} aria-describedby={describedBy("seoTitle", errors.seoTitle, true)} {...t("seoTitle")} />
          </Field>
          <Field id="seoDescription" label="Homepage description" error={errors.seoDescription} hint="About 155 letters fit. Leave blank for the built-in one." aside={<span className="text-xs text-neutral-500 tabular-nums">{text.seoDescription.length}/170</span>}>
            <Textarea rows={3} maxLength={170} placeholder={BUSINESS.description} aria-describedby={describedBy("seoDescription", errors.seoDescription, true)} {...t("seoDescription")} />
          </Field>
          <Field id="googleVerification" label="Google Search Console code" error={errors.googleVerification} hint="search.google.com/search-console → Add property → URL prefix → HTML tag. Paste the tag or only its code.">
            <Input maxLength={300} autoComplete="off" spellCheck={false} aria-describedby={describedBy("googleVerification", errors.googleVerification, true)} {...t("googleVerification")} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Analytics & ads"
          description="Paste your IDs to start measuring visitors and to run Instagram / Facebook ads. Leave blank to turn a tool off. Only the public site is tracked, never the admin."
        />
        <CardBody className="grid gap-4 md:grid-cols-2">
          <Field
            id="gaMeasurementId"
            label="Google Analytics 4: Measurement ID"
            error={errors.gaMeasurementId}
            hint="analytics.google.com → Admin → Data streams → your website. Looks like G-XXXXXXXXXX."
          >
            <Input
              maxLength={20}
              placeholder="G-XXXXXXXXXX"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={describedBy("gaMeasurementId", errors.gaMeasurementId, true)}
              {...t("gaMeasurementId")}
            />
          </Field>
          <Field
            id="metaPixelId"
            label="Meta Pixel ID (Facebook / Instagram)"
            error={errors.metaPixelId}
            hint="business.facebook.com → Events Manager → Data sources → your pixel. Digits only."
          >
            <Input
              maxLength={20}
              inputMode="numeric"
              placeholder="1234567890123456"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={describedBy("metaPixelId", errors.metaPixelId, true)}
              {...t("metaPixelId")}
            />
          </Field>
        </CardBody>
      </Card>

      {ONLINE_CHECKOUT ? (
        <Card>
          <CardHeader
            title="Delivery & tax"
            description="Whole Pakistani rupees. Applied at checkout to new orders only. The delivery fee is charged on every order, whether the customer pays 100% or 50% in advance."
          />
          <CardBody className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                id="deliveryFee"
                label="Delivery fee (PKR)"
                error={errors.deliveryFee}
                hint="Flat charge added to every order (e.g. 250)."
              >
                <Input
                  id="deliveryFee"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={deliveryFee}
                  invalid={!!errors.deliveryFee}
                  aria-describedby={describedBy("deliveryFee", errors.deliveryFee, true)}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                />
              </Field>
              <Field
                id="freeDeliveryThreshold"
                label="Free delivery from (PKR, optional promotion)"
                error={errors.freeDeliveryThreshold}
                hint={
                  freeThreshold.trim() && Number(freeThreshold) > 0
                    ? `Orders of ${formatPrice(Number(freeThreshold))} or more ship free; smaller ones pay the delivery fee.`
                    : "Leave blank to charge delivery on every order."
                }
              >
                <Input
                  id="freeDeliveryThreshold"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={freeThreshold}
                  invalid={!!errors.freeDeliveryThreshold}
                  aria-describedby={describedBy("freeDeliveryThreshold", errors.freeDeliveryThreshold, true)}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                />
              </Field>
            </div>
            <Checkbox
              id="taxEnabled"
              label="Charge tax"
              description="Adds tax on the order subtotal at checkout."
              checked={taxEnabled}
              onChange={(e) => setTaxEnabled(e.target.checked)}
            />
            {taxEnabled ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="taxRate" label="Tax rate (%)" error={errors.taxRateBps} hint="e.g. 17 for 17%. Up to two decimals.">
                  <Input
                    id="taxRate"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.01}
                    value={taxPercent}
                    invalid={!!errors.taxRateBps}
                    aria-describedby={describedBy("taxRate", errors.taxRateBps, true)}
                    onChange={(e) => setTaxPercent(e.target.value)}
                  />
                </Field>
                <Field id="taxLabel" label="Tax label" error={errors.taxLabel} hint='Shown on cart and invoices, e.g. "GST".'>
                  <Input maxLength={40} aria-describedby={describedBy("taxLabel", errors.taxLabel, true)} {...t("taxLabel")} />
                </Field>
              </div>
            ) : null}
          </CardBody>
        </Card>
      ) : null}

      {ONLINE_CHECKOUT ? (
        <Card id="payment-accounts">
          <CardHeader
            title="Payment accounts"
            description="Shown on the checkout page. Customers scan your QR code, pay, and upload a screenshot. Only accounts that are switched on, filled in and have a QR code uploaded are shown."
          />
          <CardBody className="space-y-6">
            <fieldset className="space-y-4">
              <Checkbox
                id="bankEnabled"
                label="Bank transfer"
                description="Show your bank account at checkout."
                checked={bankEnabled}
                onChange={(e) => setBankEnabled(e.target.checked)}
              />
              {bankEnabled ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <Field id="bankName" label="Bank name" error={errors.bankName} hint="e.g. Meezan Bank">
                    <Input maxLength={80} aria-describedby={describedBy("bankName", errors.bankName, true)} {...t("bankName")} />
                  </Field>
                  <Field id="bankAccountTitle" label="Account title" error={errors.bankAccountTitle}>
                    <Input maxLength={100} {...t("bankAccountTitle")} />
                  </Field>
                  <Field id="bankIban" label="IBAN" error={errors.bankIban} hint="24 characters starting with PK">
                    <Input maxLength={40} autoCapitalize="characters" aria-describedby={describedBy("bankIban", errors.bankIban, true)} {...t("bankIban")} />
                  </Field>
                  <Field id="bankAccountNumber" label="Account number" error={errors.bankAccountNumber}>
                    <Input inputMode="numeric" maxLength={40} {...t("bankAccountNumber")} />
                  </Field>
                  {qrField("bankQrUrl", "Bank / Raast QR code")}
                </div>
              ) : null}
            </fieldset>
            <fieldset className="space-y-4 border-t border-neutral-200 pt-6">
              <Checkbox
                id="easypaisaEnabled"
                label="EasyPaisa"
                checked={easypaisaEnabled}
                onChange={(e) => setEasypaisaEnabled(e.target.checked)}
              />
              {easypaisaEnabled ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <Field id="easypaisaTitle" label="Account title" error={errors.easypaisaTitle}>
                    <Input maxLength={100} {...t("easypaisaTitle")} />
                  </Field>
                  <Field id="easypaisaNumber" label="EasyPaisa number" error={errors.easypaisaNumber} hint="e.g. 0300-1234567">
                    <Input type="tel" inputMode="tel" maxLength={20} aria-describedby={describedBy("easypaisaNumber", errors.easypaisaNumber, true)} {...t("easypaisaNumber")} />
                  </Field>
                  {qrField("easypaisaQrUrl", "EasyPaisa QR code")}
                </div>
              ) : null}
            </fieldset>
            <fieldset className="space-y-4 border-t border-neutral-200 pt-6">
              <Checkbox
                id="jazzcashEnabled"
                label="JazzCash"
                checked={jazzcashEnabled}
                onChange={(e) => setJazzcashEnabled(e.target.checked)}
              />
              {jazzcashEnabled ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <Field id="jazzcashTitle" label="Account title" error={errors.jazzcashTitle}>
                    <Input maxLength={100} {...t("jazzcashTitle")} />
                  </Field>
                  <Field id="jazzcashNumber" label="JazzCash number" error={errors.jazzcashNumber} hint="e.g. 0300-1234567">
                    <Input type="tel" inputMode="tel" maxLength={20} aria-describedby={describedBy("jazzcashNumber", errors.jazzcashNumber, true)} {...t("jazzcashNumber")} />
                  </Field>
                  {qrField("jazzcashQrUrl", "JazzCash QR code")}
                </div>
              ) : null}
            </fieldset>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Announcement bar" description="A short message at the top of every page, e.g. an Eid closing or a deal." />
        <CardBody className="space-y-4">
          <Checkbox
            id="announcementEnabled"
            label="Show announcement bar"
            checked={announcementEnabled}
            onChange={(e) => setAnnouncementEnabled(e.target.checked)}
          />
          <Field id="announcementText" label="Announcement text" error={errors.announcementText} aside={<span className="text-xs text-neutral-500">{text.announcementText.length}/200</span>}>
            <Input maxLength={200} aria-describedby={describedBy("announcementText", errors.announcementText)} {...t("announcementText")} />
          </Field>
        </CardBody>
      </Card>

      {ONLINE_CHECKOUT ? (
        <Card>
          <CardHeader title="Homepage media" description="https:// image URLs or site-relative paths." />
          <CardBody className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                {urlField("heroImageUrl", "Hero image")}
                <ImagePreview url={text.heroImageUrl} alt="Hero image preview" className="aspect-[16/9] w-full" />
              </div>
              <div className="space-y-2">
                {urlField("brandStoryImageUrl", "Brand story image")}
                <ImagePreview url={text.brandStoryImageUrl} alt="Brand story image preview" className="aspect-[16/9] w-full" />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-neutral-900">Social showcase</h3>
              <p className="mb-3 text-xs text-neutral-500">Up to 12 images shown in the homepage social gallery, each optionally linking to a post.</p>
              <ol className="space-y-3">
                {showcase.map((row, i) => (
                  <li key={row.key} className="flex flex-col gap-3 rounded-md border border-neutral-200 p-3 sm:flex-row">
                    <ImagePreview url={row.imageUrl} alt={row.alt} className="size-20 shrink-0" />
                    <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-3">
                      {(
                        [
                          ["imageUrl", "Image URL", "https://…"],
                          ["alt", "Alt text", "Describe the image"],
                          ["link", "Link (optional)", "https://instagram.com/p/…"],
                        ] as const
                      ).map(([f, label, ph]) => (
                        <div key={f}>
                          <label htmlFor={`showcase-${i}-${f}`} className="mb-1 block text-xs font-medium text-neutral-600">
                            {label}
                          </label>
                          <Input
                            id={`showcase-${i}-${f}`}
                            type={f === "alt" ? "text" : "url"}
                            placeholder={ph}
                            maxLength={f === "alt" ? 200 : 2048}
                            value={row[f]}
                            invalid={!!showcaseErr(i, f)}
                            onChange={(e) => setShowcase(showcase.map((s, idx) => (idx === i ? { ...s, [f]: e.target.value } : s)))}
                          />
                          {showcaseErr(i, f) ? <p className="mt-1 text-xs font-medium text-red-700">{showcaseErr(i, f)}</p> : null}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-1 sm:flex-col">
                      <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => moveShowcase(i, -1)} aria-label={`Move showcase image ${i + 1} up`}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={i === showcase.length - 1}
                        onClick={() => moveShowcase(i, 1)}
                        aria-label={`Move showcase image ${i + 1} down`}
                      >
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="hover:bg-red-50 hover:text-red-700"
                        onClick={() => setShowcase(showcase.filter((_, idx) => idx !== i))}
                        aria-label={`Remove showcase image ${i + 1}`}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
              {errors.socialShowcase ? <p className="mt-2 text-xs font-medium text-red-700">{errors.socialShowcase}</p> : null}
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={showcase.length >= 12}
                onClick={() => setShowcase([...showcase, { key: `row-${++seq.current}`, imageUrl: "", alt: "", link: "" }])}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add showcase image
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {ONLINE_CHECKOUT ? (
        <Card id="newsletter">
          <CardHeader title="Newsletter" />
          <CardBody>
            <Checkbox
              id="newsletterEnabled"
              label="Enable newsletter sign-up"
              description="Shows the sign-up form on the store. When off, new subscriptions are rejected."
              checked={newsletterEnabled}
              onChange={(e) => setNewsletterEnabled(e.target.checked)}
            />
          </CardBody>
        </Card>
      ) : null}

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Button type="submit" loading={saving}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
