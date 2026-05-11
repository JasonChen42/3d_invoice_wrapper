import type { ReceiptData } from "./receiptTypes";

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 1400;

export function createReceiptCanvas(data: ReceiptData) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");

  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  canvas.style.width = `${CANVAS_WIDTH}px`;
  canvas.style.height = `${CANVAS_HEIGHT}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  ctx.scale(dpr, dpr);
  drawPaper(ctx);
  drawReceipt(ctx, data);
  drawPaperNoise(ctx);

  return canvas;
}

function drawPaper(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = "#f7f0df";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const verticalGradient = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  verticalGradient.addColorStop(0, "rgba(255,255,255,0.34)");
  verticalGradient.addColorStop(0.48, "rgba(255,255,255,0)");
  verticalGradient.addColorStop(1, "rgba(98,84,54,0.12)");
  ctx.fillStyle = verticalGradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = "rgba(45, 39, 27, 0.08)";
  ctx.lineWidth = 1;
  for (let y = 32; y < CANVAS_HEIGHT; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(y) * 0.8);
    ctx.lineTo(CANVAS_WIDTH, y + Math.cos(y) * 0.8);
    ctx.stroke();
  }
}

function drawReceipt(ctx: CanvasRenderingContext2D, data: ReceiptData) {
  const ink = "#151515";
  let y = 82;

  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.font = "700 44px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  drawFittedText(ctx, data.merchantName.toUpperCase(), CANVAS_WIDTH / 2, y, 650, "center");
  y += 42;

  if (data.merchantAddress) {
    ctx.font = "22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    drawWrappedCenteredText(ctx, data.merchantAddress, CANVAS_WIDTH / 2, y, 620, 27, 2);
    y += 62;
  }

  drawDashedLine(ctx, 70, y, CANVAS_WIDTH - 70);
  y += 48;

  ctx.textAlign = "left";
  ctx.font = "23px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  drawKeyValue(ctx, "INVOICE", data.invoiceNo, y);
  y += 34;
  drawKeyValue(ctx, "DATE", data.date, y);
  y += 34;
  if (data.customerName) {
    drawKeyValue(ctx, "CUSTOMER", data.customerName, y);
    y += 34;
  }
  if (data.paymentMethod) {
    drawKeyValue(ctx, "PAYMENT", data.paymentMethod, y);
    y += 34;
  }

  y += 18;
  drawDashedLine(ctx, 70, y, CANVAS_WIDTH - 70);
  y += 55;

  ctx.font = "700 21px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "left";
  ctx.fillText("ITEM", 70, y);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT", CANVAS_WIDTH - 70, y);
  y += 28;
  drawDashedLine(ctx, 70, y, CANVAS_WIDTH - 70);
  y += 50;

  ctx.font = "23px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  for (const item of data.items) {
    const amount = formatMoney(data.currency, item.total);
    ctx.textAlign = "left";
    drawFittedText(ctx, item.name, 70, y, 470, "left");
    ctx.textAlign = "right";
    ctx.fillText(amount, CANVAS_WIDTH - 70, y);

    y += 31;
    ctx.font = "19px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillStyle = "rgba(21, 21, 21, 0.68)";
    ctx.textAlign = "left";
    ctx.fillText(`${item.quantity} x ${formatMoney(data.currency, item.unitPrice)}`, 92, y);
    ctx.fillStyle = ink;
    ctx.font = "23px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    y += 54;
  }

  y += 8;
  drawDashedLine(ctx, 70, y, CANVAS_WIDTH - 70);
  y += 56;

  ctx.font = "24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  drawAmountRow(ctx, "SUBTOTAL", data.subtotal, data.currency, y);
  y += 40;
  drawAmountRow(ctx, "TAX", data.tax, data.currency, y);
  y += 40;
  if (data.discount && data.discount > 0) {
    drawAmountRow(ctx, "DISCOUNT", -data.discount, data.currency, y);
    y += 40;
  }

  y += 18;
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(70, y);
  ctx.lineTo(CANVAS_WIDTH - 70, y);
  ctx.strokeStyle = "rgba(21, 21, 21, 0.86)";
  ctx.stroke();
  y += 56;

  ctx.font = "700 34px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  drawAmountRow(ctx, "TOTAL", data.total, data.currency, y);
  y += 92;

  ctx.textAlign = "center";
  ctx.font = "20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  drawWrappedCenteredText(ctx, data.note || "Thank you for your purchase.", CANVAS_WIDTH / 2, y, 600, 27, 3);

  ctx.font = "18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillStyle = "rgba(21, 21, 21, 0.48)";
  ctx.fillText("AI VERIFIED - EXPORTED - SYNCED", CANVAS_WIDTH / 2, CANVAS_HEIGHT - 96);
}

function drawKeyValue(ctx: CanvasRenderingContext2D, label: string, value: string, y: number) {
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(21, 21, 21, 0.62)";
  ctx.fillText(`${label}:`, 70, y);
  ctx.fillStyle = "#151515";
  drawFittedText(ctx, value, 230, y, 500, "left");
}

function drawAmountRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: number,
  currency: string,
  y: number,
) {
  ctx.textAlign = "left";
  ctx.fillText(label, 70, y);
  ctx.textAlign = "right";
  ctx.fillText(formatMoney(currency, value), CANVAS_WIDTH - 70, y);
}

function drawDashedLine(ctx: CanvasRenderingContext2D, x1: number, y: number, x2: number) {
  ctx.save();
  ctx.setLineDash([10, 9]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(21, 21, 21, 0.64)";
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
    if (lines.length === maxLines) break;
  }

  if (line && lines.length < maxLines) {
    lines.push(line);
  }

  for (let i = 0; i < lines.length; i++) {
    drawFittedText(ctx, lines[i], x, y + i * lineHeight, maxWidth, "center");
  }
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign,
) {
  ctx.save();
  ctx.textAlign = align;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    ctx.restore();
    return;
  }

  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}...`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(`${truncated}...`, x, y);
  ctx.restore();
}

function drawPaperNoise(ctx: CanvasRenderingContext2D) {
  const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const grain = Math.floor((hash(i) - 0.5) * 13);
    data[i] = clampByte(data[i] + grain);
    data[i + 1] = clampByte(data[i + 1] + grain);
    data[i + 2] = clampByte(data[i + 2] + grain);
  }

  ctx.putImageData(imageData, 0, 0);
}

function hash(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, value));
}

function formatMoney(currency: string, value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(value);
}
