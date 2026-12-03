"use client";

export function PrintReport() {
  return (
    <button type="button" className="button secondary no-print" onClick={() => window.print()}>
      พิมพ์หรือบันทึกรายงานเป็น PDF
    </button>
  );
}
