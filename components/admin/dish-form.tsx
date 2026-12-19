"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { upload } from "@vercel/blob/client";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch, type Control, type UseFormRegister, type UseFormSetValue } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { saveDish } from "@/app/actions/menu";
import { Sheet } from "@/components/admin/sheet";
import type { AdminDish, MenuAdminData } from "@/lib/menu-admin";
import { dishSchema } from "@/lib/menu-schema";
import { cn } from "@/lib/utils";

type FormIn = z.input<typeof dishSchema>;
type FormOut = z.output<typeof dishSchema>;

const input = "h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm text-fg placeholder:text-muted/60 focus:border-accent focus:outline-none";
const label = "grid gap-1.5 text-sm font-medium";
const section = "rounded-card border border-line bg-bg/40 p-4";

function toForm(d: AdminDish | null, fallbackCategory: number): FormIn {
  if (!d) {
    return {
      name: "",
      description: "",
      categoryId: fallbackCategory,
      stationId: null,
      image: null,
      tag: "",
      basePrice: 0,
      prepMinutes: 10,
      isPopular: false,
      isSpicy: false,
      isAvailable: true,
      variants: [],
      groups: [],
    };
  }
  return {
    id: d.id,
    name: d.name,
    description: d.description,
    categoryId: d.categoryId,
    stationId: d.stationId,
    image: d.image,
    tag: d.tag ?? "",
    basePrice: d.basePrice,
    prepMinutes: d.prepMinutes,
    isPopular: d.isPopular,
    isSpicy: d.isSpicy,
    isAvailable: d.isAvailable,
    variants: d.variants,
    groups: d.groups,
  };
}

export function DishForm({
  open,
  dish,
  categories,
  stations,
  blobReady,
  onClose,
}: {
  open: boolean;
  dish: AdminDish | null;
  categories: MenuAdminData["categories"];
  stations: MenuAdminData["stations"];
  blobReady: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(dishSchema),
    defaultValues: toForm(dish, categories[0]?.id ?? 1),
  });
  const { register, control, handleSubmit, setValue, formState } = form;
  const errors = formState.errors;
  const variants = useFieldArray({ control, name: "variants" });
  const groups = useFieldArray({ control, name: "groups" });
  const sizeLabels = (useWatch({ control, name: "variants" }) ?? []).map((v) => v.label).filter(Boolean);
  const image = useWatch({ control, name: "image" });

  const submit = handleSubmit((values) =>
    start(async () => {
      const r = await saveDish(values);
      if (!r.ok) return void toast.error(r.error);
      toast.success(dish ? `Saved “${values.name}”` : `Added “${values.name}” to the menu`, { description: "The website and table menus update right away." });
      onClose();
    }),
  );

  const firstError = Object.values(errors)[0];

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={dish ? `Edit ${dish.name}` : "Add a dish"}
      description={dish ? `${dish.categoryName} · changes go live as soon as you save` : "New dishes appear on the website and table menus straight away"}
      footer={
        <>
          {firstError && <p className="mr-auto text-sm text-danger">Check the highlighted fields</p>}
          <button onClick={onClose} className="h-10 rounded-btn border border-line px-4 text-sm">
            Cancel
          </button>
          <button onClick={submit} disabled={pending} className="h-10 rounded-btn bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110 disabled:opacity-50">
            {pending ? "Saving…" : dish ? "Save changes" : "Add dish"}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <PhotoField image={image ?? null} blobReady={blobReady} onChange={(url) => setValue("image", url, { shouldDirty: true })} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={cn(label, "sm:col-span-2")}>
            Name
            <input {...register("name")} className={cn(input, errors.name && "border-danger")} placeholder="e.g. Chicken Tikka" />
            <Err msg={errors.name?.message} />
          </label>
          <label className={cn(label, "sm:col-span-2")}>
            Description
            <textarea {...register("description")} rows={2} className={cn(input, "h-auto py-2")} placeholder="One line that makes people hungry" />
          </label>
          <label className={label}>
            Category
            <select {...register("categoryId")} className={input}>
              {(["grill", "brew"] as const).map((b) => (
                <optgroup key={b} label={b === "grill" ? "Love n' Grill" : "Love n' Brew"}>
                  {categories
                    .filter((c) => c.brand === b)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className={label}>
            Kitchen station
            <select {...register("stationId", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} className={input}>
              <option value="">— none —</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Label <span className="font-normal text-muted">(optional)</span>
            <input {...register("tag")} className={input} placeholder="Chef's special, New…" />
          </label>
          <label className={label}>
            Prep time (minutes)
            <input type="number" min={1} {...register("prepMinutes")} className={input} />
            <Err msg={errors.prepMinutes?.message} />
          </label>
        </div>

        {/* Price / sizes */}
        <div className={section}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">Price</p>
              <p className="text-xs text-muted">{variants.fields.length ? "Customers choose a size" : "One price, or add sizes (Small, Medium…)"}</p>
            </div>
            <button type="button" onClick={() => variants.append({ label: variants.fields.length ? "" : "Medium", price: 0 })} className="h-8 rounded-md border border-line px-3 text-xs font-medium hover:border-fg/40">
              + Add size
            </button>
          </div>
          {variants.fields.length === 0 ? (
            <label className={cn(label, "mt-3 w-48")}>
              Price (Rs)
              <input type="number" min={0} {...register("basePrice")} className={cn(input, errors.basePrice && "border-danger")} />
              <Err msg={errors.basePrice?.message} />
            </label>
          ) : (
            <ul className="mt-3 space-y-2">
              {variants.fields.map((f, i) => (
                <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto_8rem_auto] items-center gap-2">
                  <input {...register(`variants.${i}.label`)} placeholder="Size name (e.g. Large)" className={cn(input, errors.variants?.[i]?.label && "border-danger")} />
                  <span className="text-sm text-muted">Rs</span>
                  <input type="number" min={0} {...register(`variants.${i}.price`)} className={input} />
                  <button type="button" onClick={() => variants.remove(i)} className="grid size-10 place-items-center rounded-md text-muted hover:text-danger" aria-label="Remove size">
                    ✕
                  </button>
                </li>
              ))}
              <Err msg={errors.variants?.message ?? errors.variants?.root?.message} />
            </ul>
          )}
        </div>

        {/* Option groups */}
        <div className={section}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">Extras &amp; flavours</p>
              <p className="text-xs text-muted">Add-ons (extra cheese…) or a flavour choice (mango, chocolate…)</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => groups.append({ kind: "addon", name: "Add extras", required: false, options: [{ label: "", price: 0, variantPrices: null }] })} className="h-8 rounded-md border border-line px-3 text-xs font-medium hover:border-fg/40">
                + Add-ons
              </button>
              <button type="button" onClick={() => groups.append({ kind: "flavor", name: "Choose flavour", required: true, options: [{ label: "", price: 0, variantPrices: null }] })} className="h-8 rounded-md border border-line px-3 text-xs font-medium hover:border-fg/40">
                + Flavours
              </button>
            </div>
          </div>
          {groups.fields.length === 0 && <p className="mt-3 text-sm text-muted">No extras. Customers just pick the size and quantity.</p>}
          <div className="mt-3 space-y-3">
            {groups.fields.map((g, gi) => (
              <GroupEditor key={g.id} index={gi} control={control} register={register} setValue={setValue} sizeLabels={sizeLabels} onRemove={() => groups.remove(gi)} />
            ))}
          </div>
        </div>

        {/* Switches */}
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["isAvailable", "Available now", "Off = sold out today"],
              ["isPopular", "Popular", "Shown as a hot pick"],
              ["isSpicy", "Spicy", "Shows the flame icon"],
            ] as const
          ).map(([name, title, hint]) => (
            <label key={name} className="flex cursor-pointer items-start gap-3 rounded-btn border border-line p-3 hover:border-fg/30">
              <input type="checkbox" {...register(name)} className="mt-0.5 size-4 accent-[var(--b-accent)]" />
              <span>
                <span className="block text-sm font-medium">{title}</span>
                <span className="text-xs text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </form>
    </Sheet>
  );
}

function GroupEditor({
  index,
  control,
  register,
  setValue,
  sizeLabels,
  onRemove,
}: {
  index: number;
  control: Control<FormIn, unknown, FormOut>;
  register: UseFormRegister<FormIn>;
  setValue: UseFormSetValue<FormIn>;
  sizeLabels: string[];
  onRemove: () => void;
}) {
  const options = useFieldArray({ control, name: `groups.${index}.options` });
  const kind = useWatch({ control, name: `groups.${index}.kind` });
  const opts = useWatch({ control, name: `groups.${index}.options` }) ?? [];
  const perSizeAllowed = kind === "addon" && sizeLabels.length > 0;

  return (
    <div className="rounded-btn border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", kind === "flavor" ? "bg-[#8a72e6]/20 text-[#b8a2e6]" : "bg-accent/15 text-accent")}>
          {kind === "flavor" ? "Pick one flavour" : "Add-ons (pick any)"}
        </span>
        <span className="min-w-40 max-w-64 flex-1">
          <input {...register(`groups.${index}.name`)} className={cn(input, "h-9")} placeholder="Group title" />
        </span>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" {...register(`groups.${index}.required`)} className="size-4 accent-[var(--b-accent)]" /> Required
        </label>
        <button type="button" onClick={onRemove} className="ml-auto text-xs text-muted hover:text-danger">
          Remove group
        </button>
      </div>
      <ul className="mt-3 space-y-2">
        {options.fields.map((o, oi) => {
          const perSize = !!opts[oi]?.variantPrices;
          return (
            <li key={o.id} className="rounded-md bg-bg/50 p-2">
              <div className={cn("grid items-center gap-2", perSize ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto_6rem_auto]")}>
                <input {...register(`groups.${index}.options.${oi}.label`)} placeholder={kind === "flavor" ? "Flavour name" : "Extra name"} className={cn(input, "h-9")} />
                {!perSize && (
                  <>
                    <span className="text-xs text-muted">+Rs</span>
                    <input type="number" min={0} {...register(`groups.${index}.options.${oi}.price`)} className={cn(input, "h-9")} />
                  </>
                )}
                <button type="button" onClick={() => options.remove(oi)} className="grid size-9 place-items-center rounded-md text-muted hover:text-danger" aria-label="Remove option">
                  ✕
                </button>
              </div>
              {perSizeAllowed && (
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-1 text-xs">
                  <label className="flex items-center gap-1.5 text-muted">
                    <input
                      type="checkbox"
                      checked={perSize}
                      onChange={(e) =>
                        setValue(
                          `groups.${index}.options.${oi}.variantPrices`,
                          e.target.checked ? Object.fromEntries(sizeLabels.map((s) => [s, Number(opts[oi]?.price ?? 0)])) : null,
                          { shouldDirty: true },
                        )
                      }
                      className="size-3.5 accent-[var(--b-accent)]"
                    />
                    Price differs by size
                  </label>
                  {perSize &&
                    sizeLabels.map((s) => (
                      <label key={s} className="flex items-center gap-1 text-muted">
                        {s} +Rs
                        <span className="w-20">
                          <input type="number" min={0} {...register(`groups.${index}.options.${oi}.variantPrices.${s}` as const)} className={cn(input, "h-8")} />
                        </span>
                      </label>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => options.append({ label: "", price: 0, variantPrices: null })} className="mt-2 text-xs font-medium text-accent hover:underline">
        + Add {kind === "flavor" ? "flavour" : "extra"}
      </button>
    </div>
  );
}

function PhotoField({ image, blobReady, onChange }: { image: string | null; blobReady: boolean; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Choose an image (JPG, PNG or WebP)");
    if (file.size > 5 * 1024 * 1024) return void toast.error("Photo is over 5 MB. Choose a smaller one.");
    setBusy(true);
    setProgress(0);
    try {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
      const blob = await upload(`menu/${safe}`, file, {
        access: "public",
        handleUploadUrl: "/api/menu-image",
        onUploadProgress: (p) => setProgress(Math.round(p.percentage)),
      });
      onChange(blob.url);
      toast.success("Photo uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative size-28 shrink-0 overflow-hidden rounded-card border border-line bg-bg">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-3xl text-muted">📷</span>
        )}
        {busy && <span className="absolute inset-0 grid place-items-center bg-black/60 text-sm font-semibold">{progress}%</span>}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Photo</p>
        <div className="flex flex-wrap gap-2">
          <label className={cn("inline-flex h-9 cursor-pointer items-center rounded-btn border border-line px-3 text-sm hover:border-fg/40", (!blobReady || busy) && "pointer-events-none opacity-50")}>
            {image ? "Replace photo" : "Upload photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} disabled={!blobReady || busy} />
          </label>
          {image && (
            <button type="button" onClick={() => onChange(null)} className="h-9 rounded-btn px-3 text-sm text-muted hover:text-danger">
              Remove
            </button>
          )}
        </div>
        <p className="text-xs text-muted">JPG, PNG or WebP · up to 5 MB · square or landscape looks best</p>
      </div>
    </div>
  );
}

function Err({ msg }: { msg?: string }) {
  return msg ? <span className="text-xs font-normal text-danger">{msg}</span> : null;
}
