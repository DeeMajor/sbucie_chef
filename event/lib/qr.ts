import { randomBytes } from "node:crypto";
import QRCode from "qrcode";

export function newQrToken(): string {
  return randomBytes(18).toString("base64url");
}

export async function qrPngDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 512,
    color: { dark: "#1f1f1f", light: "#ffffff" },
  });
}

export async function qrPngBuffer(text: string): Promise<Buffer> {
  return QRCode.toBuffer(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 512,
    color: { dark: "#1f1f1f", light: "#ffffff" },
  });
}
