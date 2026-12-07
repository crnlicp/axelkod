import { useState } from "react";

const ACCEPT = "image/png,image/jpeg,image/webp";

/** Drop area for one image file, with a button that opens the file chooser. */
export function ImageDrop({ id, title, hint, button, busy, busyText, describedBy, onFile }: {
  id: string; title: string; hint: string; button: string; busy: boolean; busyText: string;
  describedBy?: string; onFile: (file: File) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault(); setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !busy) onFile(f);
      }}
      data-over={over || undefined}
      className="mt-2 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-[var(--bg-elev)] px-4 py-6 text-center transition-colors data-[over]:border-accent data-[over]:bg-[var(--brand-soft)]"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="font-medium">{title}</p>
      <label htmlFor={id} className={`btn btn-secondary ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
        {busy ? busyText : button}
      </label>
      <p className="text-sm text-muted">{hint}</p>
      <input id={id} type="file" accept={ACCEPT} className="sr-only" disabled={busy} aria-describedby={describedBy}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </div>
  );
}
