import { useState } from "react";
import { useAdminLang } from "./i18n";

/** What to load for an image setting in the admin: site paths as they are; an https URL
 * on the canonical domain by its path (the admin may run on the canister address,
 * before the domain serves anything); any other https URL as it is. */
export function previewSrc(value: string, base?: string): string | null {
  const v = value.trim();
  if (/^\/(?!\/)/.test(v)) return v;
  if (!v.startsWith("https://")) return null;
  try {
    const u = new URL(v);
    const b = base?.trim().replace(/\/+$/, "");
    return b && v.startsWith(`${b}/`) ? u.pathname : v;
  } catch {
    return null;
  }
}

/** Preview under an image field; says so when the image can't be loaded. */
export function ImagePreview({ value, base, className = "max-h-40" }: { value: string; base?: string; className?: string }) {
  const { t } = useAdminLang();
  const src = previewSrc(value, base);
  const [failed, setFailed] = useState<string | null>(null);
  if (!src) return null;
  if (failed === src) return <p className="mt-2 text-sm text-[var(--error)]">{t.imageBroken}</p>;
  return (
    <img src={src} alt={t.imagePreview} onError={() => setFailed(src)}
      className={`mt-2 block max-w-full rounded-md border border-border bg-[var(--bg-elev)] object-contain ${className}`} />
  );
}
