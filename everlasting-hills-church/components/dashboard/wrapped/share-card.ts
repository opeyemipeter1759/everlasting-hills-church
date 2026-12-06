"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { cssFont, drawCover, loadImage } from "@/components/picnic/status-canvas";
import { initials, plural } from "./slides/copy";

const W = 1080;
const H = 1920;

/**
 * The share image, 1080×1920 (a phone status): the member's own year only.
 * No other member's name or figures are ever drawn on it.
 */
export function drawShareCard(ctx: CanvasRenderingContext2D, data: WrappedResponse, photo: HTMLImageElement | null): void {
  const serif = cssFont("--nf-playfair", "Georgia, serif");
  const sans = cssFont("--nf-jakarta", "Helvetica, Arial, sans-serif");
  const g = data.gathering;
  const w = data.word;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#4A0818");
  bg.addColorStop(0.55, "#87102C");
  bg.addColorStop(1, "#C2185B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";

  // The member's photo in a circle, or their initial.
  const cx = W / 2, cy = 380, r = 150;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fill();
  if (photo) {
    ctx.clip();
    drawCover(ctx, photo, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 120px ${sans}`;
    ctx.textBaseline = "middle";
    ctx.fillText(initials(data.member?.firstName ?? "") || "EH", cx, cy + 6);
  }
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 40px ${sans}`;
  ctx.fillText(data.member?.firstName ? `${data.member.firstName}'s` : "My", W / 2, 640);
  ctx.font = `800 120px ${serif}`;
  ctx.fillText(`${data.year ?? ""} Wrapped`, W / 2, 780);

  const rows: [string, string][] = [
    [String(g?.attended ?? 0), `of ${plural(g?.held ?? 0, "services")} attended`],
    [String(g?.longestRun ?? 0), "in a row, my longest run"],
    [`about ${w?.minutes ?? 0}`, "minutes of sermons"],
    [String(w?.planDays ?? 0), w?.planDays === 1 ? "reading plan day" : "reading plan days"],
  ];
  rows.forEach(([big, label], i) => {
    const y = 980 + i * 200;
    ctx.font = `900 110px ${sans}`;
    ctx.fillText(big, W / 2, y);
    ctx.font = `500 38px ${sans}`;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(label, W / 2, y + 56);
    ctx.fillStyle = "#FFFFFF";
  });

  ctx.font = `700 40px ${serif}`;
  ctx.fillText("Everlasting Hills Church", W / 2, H - 120);
}

async function memberPhoto(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await loadImage(url, true);
  } catch {
    return null; // drawn as initials instead
  }
}

/**
 * Builds the PNG and opens the share sheet when the device can share files,
 * otherwise downloads it. A dismissed share sheet rejects with AbortError.
 */
export async function shareWrapped(data: WrappedResponse): Promise<"shared" | "downloaded"> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  drawShareCard(ctx, data, await memberPhoto(data.member?.photoUrl));
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the image"))), "image/png"));
  const name = `ehc-wrapped-${data.year}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text: `My ${data.year} Wrapped at Everlasting Hills Church` });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
