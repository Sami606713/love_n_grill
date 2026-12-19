import { z } from "zod";

/**
 * Dish rules, shared by the menu editor form (browser) and saveDish (server),
 * so both always validate exactly the same way.
 */
export const money = z.coerce.number().int("Whole rupees only").min(0, "Can't be negative").max(1_000_000);

const optionSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1, "Name the option").max(60),
  price: money,
  variantPrices: z.record(z.string(), money).nullable(),
});

const groupSchema = z.object({
  id: z.number().int().positive().optional(),
  kind: z.enum(["addon", "flavor"]),
  name: z.string().trim().min(1, "Name the group").max(60),
  required: z.boolean(),
  options: z.array(optionSchema).min(1, "Add at least one option").max(40),
});

export const dishSchema = z
  .object({
    id: z.number().int().positive().optional(),
    name: z.string().trim().min(2, "Name is too short").max(80),
    description: z.string().trim().max(300),
    categoryId: z.coerce.number().int().positive("Choose a category"),
    stationId: z.coerce.number().int().positive().nullable(),
    // Uploaded photos (https Blob URLs) or the bundled photos in /public/uploads.
    image: z
      .string()
      .max(500)
      .refine((v) => v.startsWith("/uploads/") || /^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//i.test(v), "Upload the photo again")
      .nullable(),
    tag: z.string().trim().max(30),
    basePrice: money.nullable(),
    prepMinutes: z.coerce.number().int().min(1).max(120),
    isPopular: z.boolean(),
    isSpicy: z.boolean(),
    isAvailable: z.boolean(),
    variants: z
      .array(z.object({ id: z.number().int().positive().optional(), label: z.string().trim().min(1, "Name the size").max(30), price: money }))
      .max(10),
    groups: z.array(groupSchema).max(8),
  })
  .superRefine((d, ctx) => {
    if (d.variants.length === 0 && d.basePrice == null) ctx.addIssue({ code: "custom", path: ["basePrice"], message: "Set a price, or add sizes" });
    const labels = d.variants.map((v) => v.label.toLowerCase());
    if (new Set(labels).size !== labels.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Size names must be different" });
  });

export type DishInput = z.input<typeof dishSchema>;

