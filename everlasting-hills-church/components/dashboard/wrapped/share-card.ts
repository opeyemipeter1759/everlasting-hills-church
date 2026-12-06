"use client";

import type { WrappedResponse } from "@/lib/api/wrapped";
import { cssFont, drawCover, loadImage, roundRect } from "@/components/picnic/status-canvas";
import { persona } from "./persona";
import { initials } from "./slides/copy";

const W = 1080;
const H = 1920;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/**
 * The share image, 1080×1920 (a phone status), drawn like the summary slide:
 * the member's own year only. No other member's name or figures are drawn.
 */
export function drawShareCard(ctx: CanvasRenderingContext2D, data: WrappedResponse, photo: HTMLImageElement | null): void {
  const serif = cssFont("--nf-playfair", "Georgia, serif");
  const sans = cssFont("--nf-jakarta", "Helvetica, Arial, sans-serif");
  const g = data.gathering;
  const w = data.word;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#2A0410");
  bg.addColorStop(0.55, "#87102C");
  bg.addColorStop(1, "#C2185B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, 120, 220, 620, "rgba(255,183,3,0.45)");
  glow(ctx, 980, 1250, 700, "rgba(123,44,191,0.55)");
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // The member's photo in a white ring, or their initial.
  const cx = W / 2, cy = 360, r = 170;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#C2185B";
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (photo) drawCover(ctx, photo, cx - r, cy - r, r * 2, r * 2);
  else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 150px ${sans}`;
    ctx.textBaseline = "middle";
    ctx.fillText(initials(data.member?.firstName ?? "") || "EH", cx, cy + 8);
  }
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 44px ${sans}`;
  ctx.fillText(data.member?.firstName ? `${data.member.firstName}'s` : "My", W / 2, 640);
  ctx.font = `900 128px ${serif}`;
  ctx.fillText(`${data.year ?? ""} Wrapped`, W / 2, 770);

  const p = persona(data);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, 190, 820, 700, 96, 48);
  ctx.fill();
  ctx.fillStyle = "#FFD166";
  ctx.font = `800 50px ${sans}`;
  ctx.fillText(p.title, W / 2, 886);

  // Only what the member took part in.
  const tiles = ([
    [g?.attended ?? 0, String(g?.attended ?? 0), "services"],
    [g?.longestRun ?? 0, String(g?.longestRun ?? 0), "in a row"],
    [w?.minutes ?? 0, `about ${w?.minutes ?? 0}`, "sermon minutes"],
    [w?.planDays ?? 0, String(w?.planDays ?? 0), "reading plan days"],
    [data.writing?.published ?? 0, String(data.writing?.published ?? 0), "articles"],
  ] as [number, string, string][]).filter(([n]) => n > 0).slice(0, 4).map(([, big, label]) => [big, label] as [string, string]);
  tiles.forEach(([big, label], i) => {
    const x = 90 + (i % 2) * 460;
    const y = 980 + Math.floor(i / 2) * 330;
    ctx.fillStyle = "rgba(255,255,255,0.13)";
    roundRect(ctx, x, y, 440, 300, 44);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 ${big.length > 6 ? 84 : 120}px ${sans}`;
    ctx.fillText(big, x + 220, y + 175);
    ctx.font = `600 38px ${sans}`;
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(label, x + 220, y + 240);
  });

  const top = w?.topSermons[0];
  if (top) {
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = `600 36px ${sans}`;
    ctx.fillText("My top sermon", W / 2, 1710);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 46px ${sans}`;
    ctx.fillText(top.title.length > 34 ? `${top.title.slice(0, 33)}…` : top.title, W / 2, 1768);
  }
  ctx.font = `700 40px ${serif}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("Everlasting Hills Church", W / 2, H - 70);
}

function render(data: WrappedResponse, photo: HTMLImageElement | null): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is not available"));
  drawShareCard(ctx, data, photo);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the image"))), "image/png"));
}

/**
 * Builds the share PNG. A photo that fails to load, or that the browser will
 * not let us export, is drawn as initials instead.
 */
export async function makeShareImage(data: WrappedResponse): Promise<Blob> {
  const url = data.member?.photoUrl;
  const photo = url ? await loadImage(url, true).catch(() => null) : null;
  if (!photo) return render(data, null);
  return render(data, photo).catch(() => render(data, null));
}
