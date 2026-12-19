import { formatPKR } from "@/lib/pricing";
import type { RestaurantSettings } from "@/lib/types";

export type ReceiptProps = {
  s: Pick<RestaurantSettings, "address" | "phone" | "hours">;
  /** e.g. ["LG-1042", "TAKEAWAY"] or ["R-1001", "TABLE 4"] */
  heading: [string, string];
  info: string[];
  banner?: string;
  lines: { key: string | number; quantity: number; name: string; details?: string; lineTotal: number }[];
  subtotal: number;
  deliveryFee?: number;
  tax: number;
  total: number;
  status: string;
};

/** 80 mm receipt body: prints on thermal receipt printers and normal printers alike. */
export function Receipt({ s, heading, info, banner, lines, subtotal, deliveryFee = 0, tax, total, status }: ReceiptProps) {
  return (
    <article className="mx-auto w-[80mm] bg-white p-[5mm] font-mono text-[11px] leading-snug text-black shadow print:shadow-none">
      <style>{`@page { size: 80mm auto; margin: 4mm; } @media print { [data-brand] { background: white !important; } }`}</style>
      <header className="text-center">
        <p className="text-[15px] font-bold">LOVE N&apos; GRILL</p>
        <p>Love n&apos; Brew inside</p>
        <p>{s.address}</p>
        <p>{s.phone}</p>
      </header>
      <hr className="my-2 border-dashed border-black" />
      <p className="flex justify-between font-bold">
        <span>{heading[0]}</span>
        <span>{heading[1]}</span>
      </p>
      {info.map((t) => (
        <p key={t}>{t}</p>
      ))}
      {banner && <p className="mt-1 text-center font-bold">*** {banner} ***</p>}
      <hr className="my-2 border-dashed border-black" />
      <table className="w-full">
        <tbody>
          {lines.map((l) => (
            <tr key={l.key} className="align-top">
              <td className="pr-1">{l.quantity}x</td>
              <td className="w-full">
                {l.name}
                {l.details && <div className="text-[10px]">{l.details}</div>}
              </td>
              <td className="whitespace-nowrap pl-1 text-right">{l.lineTotal.toLocaleString("en-PK")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr className="my-2 border-dashed border-black" />
      <p className="flex justify-between">
        <span>Subtotal</span>
        <span>{formatPKR(subtotal)}</span>
      </p>
      {deliveryFee > 0 && (
        <p className="flex justify-between">
          <span>Delivery</span>
          <span>{formatPKR(deliveryFee)}</span>
        </p>
      )}
      {tax > 0 && (
        <p className="flex justify-between">
          <span>Tax</span>
          <span>{formatPKR(tax)}</span>
        </p>
      )}
      <p className="mt-1 flex justify-between text-[14px] font-bold">
        <span>TOTAL</span>
        <span>{formatPKR(total)}</span>
      </p>
      <p className="mt-1">{status}</p>
      <hr className="my-2 border-dashed border-black" />
      <footer className="text-center">
        <p>Thank you! Come hungry again.</p>
        <p>{s.hours}</p>
      </footer>
    </article>
  );
}
