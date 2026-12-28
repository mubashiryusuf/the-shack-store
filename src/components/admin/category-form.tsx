"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert, RefreshCw } from "lucide-react";
import type { CategoryDTO } from "@/modules/categories/category.types";
import { categoryCreateSchema } from "@/modules/categories/category.validation";
import { ONLINE_CHECKOUT } from "@/content/business";
import { apiClient } from "@/services/api-client";
import { slugify } from "@/lib/utils";
import { ImagePreview } from "./image-preview";
import { ImageUploadButton } from "./image-upload-button";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Checkbox, Field, Input, Textarea, buttonClass, describedBy } from "./ui";
import { useApiErrorHandler, zodIssuesToErrors, type FieldErrors } from "./use-api-error";

interface TemplateRow {
  key: string;
  label: string;
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className={value.length > max ? "text-xs font-medium text-red-700" : "text-xs text-neutral-500"}>
      {value.length}/{max}
    </span>
  );
}

export function CategoryForm({ category }: { category?: CategoryDTO }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const seq = useRef(0);

  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [description, setDescription] = useState(category?.description ?? "");
  const [image, setImage] = useState(category?.image ?? "");
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(category?.sortOrder ?? 0));
  const [template, setTemplate] = useState<TemplateRow[]>(() =>
    (category?.attributeTemplate ?? []).map((label, i) => ({ key: `init-${i}`, label })),
  );
  const [seoTitle, setSeoTitle] = useState(category?.seo.title ?? "");
  const [seoDescription, setSeoDescription] = useState(category?.seo.description ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  function showErrors(next: FieldErrors) {
    setErrors(next);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  function moveTemplate(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= template.length) return;
    const next = [...template];
    [next[index], next[target]] = [next[target], next[index]];
    setTemplate(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const sort = sortOrder.trim() === "" ? 0 : Number(sortOrder);
    const payload = {
      name,
      slug: slug.trim() ? slug.trim() : undefined,
      description,
      image: image.trim(),
      isActive,
      sortOrder: sort,
      attributeTemplate: template.map((t) => t.label.trim()).filter(Boolean),
      seo: { title: seoTitle, description: seoDescription },
    };
    const parsed = categoryCreateSchema.safeParse(payload);
    if (!parsed.success) {
      showErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      if (category) {
        await apiClient.patch<CategoryDTO>(`/admin/categories/${category.id}`, payload);
        toast.success("Menu section saved.");
        router.refresh();
      } else {
        const { data } = await apiClient.post<CategoryDTO>("/admin/categories", payload);
        toast.success(`"${data.name}" created.`);
        router.push("/admin/categories");
        router.refresh();
      }
    } catch (error) {
      const fe = handleError(error, "Could not save the section.");
      if (Object.keys(fe).length > 0) showErrors(fe);
    } finally {
      setSaving(false);
    }
  }

  const errorCount = Object.keys(errors).length;
  const templateErr = Object.entries(errors).find(([k]) => k.startsWith("attributeTemplate"))?.[1];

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

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Details" />
            <CardBody className="space-y-4">
              <Field id="name" label="Name" required error={errors.name}>
                <Input
                  id="name"
                  value={name}
                  maxLength={80}
                  invalid={!!errors.name}
                  aria-describedby={describedBy("name", errors.name)}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slugTouched) setSlug(slugify(e.target.value));
                  }}
                />
              </Field>
              <Field
                id="slug"
                label="URL slug"
                error={errors.slug}
                hint="Used in links to this section. Auto-filled from the name."
                aside={
                  slugTouched && name ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded text-xs font-medium text-neutral-600 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                      onClick={() => {
                        setSlug(slugify(name));
                        setSlugTouched(false);
                      }}
                    >
                      <RefreshCw className="size-3" aria-hidden="true" />
                      Regenerate
                    </button>
                  ) : null
                }
              >
                <Input
                  id="slug"
                  className="font-mono"
                  value={slug}
                  maxLength={120}
                  invalid={!!errors.slug}
                  aria-describedby={describedBy("slug", errors.slug, true)}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                />
              </Field>
              <Field
                id="description"
                label="Description"
                hint="One or two lines shown beside the section on the menu."
                error={errors.description}
              >
                <Textarea
                  id="description"
                  rows={4}
                  maxLength={2000}
                  value={description}
                  invalid={!!errors.description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              {ONLINE_CHECKOUT ? (
                <Field id="image" label="Banner image" error={errors.image} hint="Upload a wide photo, or paste an https:// image URL. Shown under the collection title.">
                  <div className="flex gap-3">
                    <ImagePreview url={image} alt={name} className="size-20 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input
                        id="image"
                        inputMode="url"
                        placeholder="Uploaded automatically, or paste https://…"
                        value={image}
                        invalid={!!errors.image}
                        aria-describedby={describedBy("image", errors.image, true)}
                        onChange={(e) => setImage(e.target.value)}
                      />
                      <div className="flex flex-wrap gap-2">
                        <ImageUploadButton onUploaded={(url) => setImage(url)} label={image ? "Replace image" : "Upload image"} />
                        {image ? (
                          <Button variant="ghost" size="sm" onClick={() => setImage("")}>
                            Remove
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </Field>
              ) : null}
            </CardBody>
          </Card>

          {ONLINE_CHECKOUT ? (
            <Card>
              <CardHeader
                title="Attribute template"
                description="Suggested attribute labels for items in this section (e.g. Spice level, Serves, Allergens). Offered when adding an item."
              />
              <CardBody className="space-y-2">
                {template.length === 0 ? <p className="text-sm text-neutral-500">No attribute labels yet.</p> : null}
                <ol className="space-y-2">
                  {template.map((row, i) => (
                    <li key={row.key} className="flex items-center gap-2">
                      <label htmlFor={`template-${i}`} className="sr-only">
                        Attribute label {i + 1}
                      </label>
                      <Input
                        id={`template-${i}`}
                        value={row.label}
                        maxLength={60}
                        placeholder="e.g. Spice level"
                        invalid={!!errors[`attributeTemplate.${i}`]}
                        onChange={(e) => setTemplate(template.map((t, idx) => (idx === i ? { ...t, label: e.target.value } : t)))}
                      />
                      <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => moveTemplate(i, -1)} aria-label={`Move label ${i + 1} up`}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={i === template.length - 1}
                        onClick={() => moveTemplate(i, 1)}
                        aria-label={`Move label ${i + 1} down`}
                      >
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="hover:bg-red-50 hover:text-red-700"
                        onClick={() => setTemplate(template.filter((_, idx) => idx !== i))}
                        aria-label={`Remove label ${i + 1}`}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ol>
                {templateErr ? <p className="text-xs font-medium text-red-700">{templateErr}</p> : null}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={template.length >= 30}
                  onClick={() => setTemplate([...template, { key: `row-${++seq.current}`, label: "" }])}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add label
                </Button>
              </CardBody>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Visibility" />
            <CardBody className="space-y-4">
              <Checkbox
                id="isActive"
                label="Active"
                description="Hidden sections and their items do not show on the menu."
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <Field id="sortOrder" label="Sort order" error={errors.sortOrder} hint="Lower numbers appear first.">
                <Input
                  id="sortOrder"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000}
                  step={1}
                  value={sortOrder}
                  invalid={!!errors.sortOrder}
                  aria-describedby={describedBy("sortOrder", errors.sortOrder, true)}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </Field>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Google search" description="Leave blank for the built-in wording. The description also shows at the top of the section's page." />
            <CardBody className="space-y-4">
              <Field id="seoTitle" label="Title" error={errors["seo.title"] ?? errors.seo} aside={<Counter value={seoTitle} max={70} />}>
                <Input id="seoTitle" value={seoTitle} invalid={!!errors["seo.title"]} onChange={(e) => setSeoTitle(e.target.value)} />
              </Field>
              <Field id="seoDescription" label="Description" error={errors["seo.description"]} aside={<Counter value={seoDescription} max={170} />}>
                <Textarea
                  id="seoDescription"
                  rows={3}
                  value={seoDescription}
                  invalid={!!errors["seo.description"]}
                  onChange={(e) => setSeoDescription(e.target.value)}
                />
              </Field>
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link href="/admin/categories" className={buttonClass("outline")}>
          Cancel
        </Link>
        <Button type="submit" loading={saving}>
          {saving ? "Saving…" : category ? "Save changes" : "Add menu section"}
        </Button>
      </div>
    </form>
  );
}
