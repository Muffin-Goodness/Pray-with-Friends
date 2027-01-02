export type PrayerShareCard = {
  text: string;
  author: string;
  date: string;
};

const WIDTH = 1080;
const PAD = 80;

export async function renderPrayerShareImage(card: PrayerShareCard): Promise<Blob> {
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Canvas is not available");
  measure.font = "500 46px Georgia, 'Times New Roman', serif";
  const quote = `“${card.text.replace(/\s+/g, " ")?.trim()}”`;
  const lines = wrapLines(measure, quote, WIDTH - PAD * 2, 14);
  const height = PAD + 150 + lines.length * 66 + 280;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  ctx.fillStyle = "#FAFAF8";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.strokeStyle = "#D9A92A";
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, WIDTH - 24, height - 24);

  ctx.fillStyle = "#4FA3D9";
  ctx.font = "700 48px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("Pray with Friends", PAD, PAD + 48);
  ctx.fillStyle = "#F6CC46";
  ctx.fillRect(PAD, PAD + 72, 140, 8);

  ctx.fillStyle = "#1C1915";
  ctx.font = "500 46px Georgia, 'Times New Roman', serif";
  let y = PAD + 160;
  for (const line of lines) {
    ctx.fillText(line, PAD, y);
    y += 66;
  }

  y += 28;
  ctx.fillStyle = "#3A2A05";
  ctx.font = "600 32px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(`${card.author} · ${card.date} · Public`, PAD, y);

  y += 88;
  ctx.fillStyle = "#4FA3D9";
  ctx.font = "700 36px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("Pray with me on Pray with Friends", PAD, y);
  y += 48;
  ctx.fillStyle = "#9A6A00";
  ctx.font = "500 30px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("prayerx.grok.me", PAD, y);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the image");
  return blob;
}

export function downloadPrayerImage(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "prayerx-prayer.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function sharePrayerImageFile(blob: Blob) {
  const file = new File([blob], "prayerx-prayer.png", { type: "image/png" });
  if (typeof navigator.share !== "function" || !navigator.canShare?.({ files: [file] })) {
    throw new Error("Sharing images is not supported");
  }
  await navigator.share({
    files: [file],
    title: "Pray with Friends",
    text: "Pray with me on Pray with Friends",
  });
}

export function canSharePrayerImage(blob: Blob | null) {
  if (!blob || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [new File([blob], "prayerx-prayer.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}


function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = next;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length === maxLines) {
    const used = lines.join(" ").split(" ").length;
    if (used < words.length) {
      const last = lines[maxLines - 1] ?? "";
      lines[maxLines - 1] = last.replace(/[.”"]*$/, "") + "…”";
    }
  }
  return lines;
}
