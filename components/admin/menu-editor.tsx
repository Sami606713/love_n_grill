"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { duplicateDish, setDishAvailable, setDishHidden } from "@/app/actions/menu";
import { columnHelperFor, DataTable, type Columns } from "@/components/admin/data-table";
import { DishForm } from "@/components/admin/dish-form";
import { formatPKR } from "@/lib/pricing";
import type { AdminDish, MenuAdminData } from "@/lib/menu-admin";
import { cn } from "@/lib/utils";

type Row = AdminDish & { priceFrom: number; priceTo: number };
const helper = columnHelperFor<Row>();

const select = "h-10 rounded-btn border border-line bg-surface px-3 text-sm text-fg focus:border-accent focus:outline-none";

export function MenuEditor({ data, blobReady }: { data: MenuAdminData; blobReady: boolean }) {
  const [brand, setBrand] = useState<"all" | "grill" | "brew">("all");
  const [category, setCategory] = useState<number | "all">("all");
  const [status, setStatus] = useState<"live" | "available" | "soldout" | "hidden" | "all">("live");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminDish | "new" | null>(null);

  const rows: Row[] = useMemo(
    () =>
      data.dishes
        .filter((d) => brand === "all" || d.brand === brand)
        .filter((d) => category === "all" || d.categoryId === category)
        .filter((d) =>
          status === "all" ? true : status === "hidden" ? d.isHidden : status === "live" ? !d.isHidden : status === "available" ? !d.isHidden && d.isAvailable : !d.isHidden && !d.isAvailable,
        )
        .map((d) => {
          const prices = d.variants.length ? d.variants.map((v) => v.price) : [d.basePrice ?? 0];
          return { ...d, priceFrom: Math.min(...prices), priceTo: Math.max(...prices) };
        }),
    [data.dishes, brand, category, status],
  );

  const columns: Columns<Row> = useMemo(
    () => [
      helper.accessor("name", {
        header: "Dish",
        cell: (info) => <DishCell dish={info.row.original} />,
      }),
      helper.accessor("categoryName", { header: "Category", cell: (info) => <span className="text-muted">{info.getValue()}</span> }),
      helper.accessor("priceFrom", {
        header: "Price",
        cell: (info) => {
          const r = info.row.original;
          return <span className="tabular-nums">{r.priceFrom === r.priceTo ? formatPKR(r.priceFrom) : `${formatPKR(r.priceFrom)} – ${formatPKR(r.priceTo)}`}</span>;
        },
      }),
      helper.display({ id: "status", header: "On menu", cell: (info) => <StatusCell dish={info.row.original} /> }),
      helper.display({ id: "actions", header: "", cell: (info) => <RowActions dish={info.row.original} onEdit={() => setEditing(info.row.original)} /> }),
    ],
    [],
  );

  const categories = data.categories.filter((c) => brand === "all" || c.brand === brand);

  return (
    <div className="space-y-4">
      {!blobReady && (
        <p className="rounded-card border border-accent-2/30 bg-accent-2/10 p-3 text-sm text-accent-2">
          Photo uploads aren&apos;t configured on this server (BLOB_READ_WRITE_TOKEN missing). Everything else works.
        </p>
      )}

      {/* Filters, one row above the table */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-btn border border-line bg-surface p-1">
          {(["all", "grill", "brew"] as const).map((b) => (
            <button
              key={b}
              onClick={() => {
                setBrand(b);
                setCategory("all");
              }}
              className={cn("h-8 rounded-md px-3 text-sm", brand === b ? "bg-fg font-semibold text-bg" : "text-muted hover:text-fg")}
            >
              {b === "all" ? "All" : b === "grill" ? "🔥 Grill" : "☕ Brew"}
            </button>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value === "all" ? "all" : Number(e.target.value))} className={select} aria-label="Category">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={select} aria-label="Status">
          <option value="live">On the menu</option>
          <option value="available">Available</option>
          <option value="soldout">Sold out</option>
          <option value="hidden">Hidden</option>
          <option value="all">Everything</option>
        </select>
        <span className="w-56">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes…" className={cn(select, "w-full")} aria-label="Search dishes" />
        </span>
        <button onClick={() => setEditing("new")} className="ml-auto h-10 rounded-btn bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
          + Add dish
        </button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        search={search}
        onRowClick={(r) => setEditing(r)}
        rowClassName={(r) => (r.isHidden ? "opacity-50" : undefined)}
        empty="No dishes match these filters"
      />

      <DishForm
        key={editing === "new" ? "new" : (editing?.id ?? "none")}
        open={editing !== null}
        dish={editing === "new" ? null : editing}
        categories={data.categories}
        stations={data.stations}
        blobReady={blobReady}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function DishCell({ dish }: { dish: AdminDish }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-bg">
        {dish.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dish.image} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="grid size-full place-items-center text-lg text-muted">🍽</span>
        )}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">{dish.name}</p>
        <p className="flex flex-wrap gap-1 text-[11px] text-muted">
          {dish.isPopular && <span className="rounded bg-accent/15 px-1.5 text-accent">Popular</span>}
          {dish.isSpicy && <span className="rounded bg-danger/15 px-1.5 text-danger">Spicy</span>}
          {dish.variants.length > 0 && <span>{dish.variants.length} sizes</span>}
          {dish.groups.length > 0 && <span>· {dish.groups.reduce((n, g) => n + g.options.length, 0)} options</span>}
        </p>
      </div>
    </div>
  );
}

function StatusCell({ dish }: { dish: AdminDish }) {
  const [pending, start] = useTransition();
  if (dish.isHidden) return <span className="rounded-full bg-fg/8 px-2.5 py-1 text-xs text-muted">Hidden</span>;
  return (
    <button
      role="switch"
      aria-checked={dish.isAvailable}
      aria-label={dish.isAvailable ? "Available, tap to mark sold out" : "Sold out, tap to make available"}
      disabled={pending}
      onClick={(e) => {
        e.stopPropagation();
        start(async () => {
          await setDishAvailable(dish.id, !dish.isAvailable);
          toast.success(dish.isAvailable ? `${dish.name} marked sold out` : `${dish.name} is available again`);
        });
      }}
      className="flex items-center gap-2 text-xs"
    >
      <span className={cn("relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors", dish.isAvailable ? "bg-ok" : "bg-fg/15")}>
        <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-[left]", dish.isAvailable ? "left-[18px]" : "left-0.5")} />
      </span>
      <span className={dish.isAvailable ? "text-ok" : "text-muted"}>{dish.isAvailable ? "Available" : "Sold out"}</span>
    </button>
  );
}

function RowActions({ dish, onEdit }: { dish: AdminDish; onEdit: () => void }) {
  const [pending, start] = useTransition();
  const btn = "h-8 rounded-md border border-line px-2.5 text-xs font-medium hover:border-fg/40 disabled:opacity-40";
  return (
    <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      <button className={btn} onClick={onEdit}>
        Edit
      </button>
      <button
        className={btn}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await duplicateDish(dish.id);
            if (r.ok) toast.success(`Copied “${dish.name}”. The copy starts switched off.`);
            else toast.error("Couldn't copy that dish");
          })
        }
      >
        Duplicate
      </button>
      <button
        className={cn(btn, !dish.isHidden && "hover:border-danger/60 hover:text-danger")}
        disabled={pending}
        onClick={() =>
          start(async () => {
            await setDishHidden(dish.id, !dish.isHidden);
            toast.success(dish.isHidden ? `${dish.name} is back on the menu` : `${dish.name} hidden from the menu`, {
              description: dish.isHidden ? undefined : "Past orders keep it. You can bring it back from “Hidden”.",
            });
          })
        }
      >
        {dish.isHidden ? "Unhide" : "Hide"}
      </button>
    </div>
  );
}
