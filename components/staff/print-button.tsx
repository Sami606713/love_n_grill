"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-md bg-[#0b0908] px-5 py-3 text-sm font-bold uppercase tracking-wider text-[#f7efe5]">
      Print
    </button>
  );
}
