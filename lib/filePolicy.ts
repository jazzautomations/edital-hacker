export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const MAX_UPLOAD_BODY = MAX_DOCUMENT_BYTES + 128 * 1024;

/** Enforce the byte limit even if Content-Length is missing or dishonest. */
export async function readLimited(request: Request, limit: number): Promise<ArrayBuffer> {
  if (Number(request.headers.get("content-length")) > limit) throw new Error("TOO_LARGE");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("EMPTY_BODY");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) { await reader.cancel(); throw new Error("TOO_LARGE"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes.buffer;
}

/** Extension and actual file header must agree. Never serve executable HTML/SVG. */
export function documentContentType(name: string, bytes: Uint8Array): string | null {
  const extension = name.split(".").pop()?.toLowerCase();
  const begins = (...values: number[]) => values.every((v, i) => bytes[i] === v);
  if (extension === "pdf" && begins(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (extension === "png" && begins(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if (["jpg", "jpeg"].includes(extension ?? "") && begins(255, 216, 255)) return "image/jpeg";
  if (extension === "webp" && begins(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  if (["docx", "xlsx"].includes(extension ?? "") && begins(80, 75, 3, 4))
    return extension === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (["doc", "xls"].includes(extension ?? "") && begins(208, 207, 17, 224, 161, 177, 26, 225))
    return extension === "doc" ? "application/msword" : "application/vnd.ms-excel";
  return null;
}

export function safeFileName(name: string): string {
  return name.split(/[\\/]/).pop()!.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 180) || "documento";
}
