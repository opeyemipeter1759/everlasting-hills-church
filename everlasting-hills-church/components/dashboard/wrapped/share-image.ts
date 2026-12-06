"use client";

export type ShareResult = "shared" | "downloaded" | "cancelled";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Opens the share sheet with the image when the device can share files. If it
 * cannot, or refuses (phones refuse when the tap was too long ago), the image
 * downloads instead. Closing the share sheet does nothing more.
 */
export async function shareImage(blob: Blob, year: number | null): Promise<ShareResult> {
  const name = `ehc-wrapped-${year ?? "year"}.png`;
  const file = new File([blob], name, { type: "image/png" });
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  if (nav?.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], text: `My ${year ?? ""} Wrapped at Everlasting Hills Church` });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
    }
  }
  download(blob, name);
  return "downloaded";
}
