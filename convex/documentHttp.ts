import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { MAX_DOCUMENT_BYTES, MAX_UPLOAD_BODY, readLimited, documentContentType, safeFileName } from "../lib/filePolicy";

function headers(request: Request) {
  const h = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Vary": "Origin" });
  const allowed = new Set(["https://editalhacker.jazzautomations.com.br", "http://localhost:3000"]);
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);
  const origin = request.headers.get("origin");
  if (origin && allowed.has(origin)) {
    h.set("Access-Control-Allow-Origin", origin);
    h.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    h.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  }
  return h;
}
const tokenOf = (r: Request) => r.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,512})$/)?.[1];
function reply(request: Request, body: object, status = 200) {
  const h = headers(request); h.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { status, headers: h });
}

export const options = httpAction(async (_ctx, request) => new Response(null, { status: 204, headers: headers(request) }));

export const upload = httpAction(async (ctx, request) => {
  const token = tokenOf(request);
  if (!token) return reply(request, { error: "Entre novamente." }, 401);
  // Authenticate before buffering or storing any user-supplied bytes.
  let profile;
  try {
    profile = await ctx.runQuery(internal.documents.uploadProfile, { token });
  } catch { return reply(request, { error: "Entre novamente." }, 401); }
  try {
    const bytes = await readLimited(request, MAX_UPLOAD_BODY);
    const form = await new Response(bytes, { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || !("name" in file) || !file.size) return reply(request, { error: "Escolha um arquivo." }, 400);
    if (file.size > MAX_DOCUMENT_BYTES) return reply(request, { error: "O limite é 15 MB." }, 413);
    const fileName = safeFileName(String(file.name));
    const contentType = documentContentType(fileName, new Uint8Array(await file.slice(0, 32).arrayBuffer()));
    if (!contentType) return reply(request, { error: "Use PDF, JPG, PNG, WebP, Word ou Excel com formato válido." }, 415);
    const name = String(form.get("name") ?? "").trim().slice(0, 200);
    const kind = String(form.get("kind") ?? "outros").slice(0, 40);
    const expiresAt = String(form.get("expiresAt") ?? "");
    if (!name || (expiresAt && !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt))) return reply(request, { error: "Confira o nome e a validade." }, 400);
    const storageId = await ctx.storage.store(new Blob([file], { type: contentType }));
    try {
      const id = await ctx.runMutation(internal.documents.createWithFile, {
        token, profileId: profile._id, storageId, name, kind, expiresAt: expiresAt || undefined,
        fileName, contentType, size: file.size,
      });
      return reply(request, { id });
    } catch (error) { await ctx.storage.delete(storageId); throw error; }
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "TOO_LARGE";
    return reply(request, { error: tooLarge ? "O limite é 15 MB." : "Não foi possível salvar. Confira o arquivo e entre novamente." }, tooLarge ? 413 : 400);
  }
});

export const download = httpAction(async (ctx, request) => {
  const token = tokenOf(request);
  if (!token) return reply(request, { error: "Entre novamente." }, 401);
  try {
    const bytes = await readLimited(request, 4096);
    const { id } = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof id !== "string") return reply(request, { error: "Documento inválido." }, 400);
    const doc = await ctx.runQuery(internal.documents.readFile, { token, id: id as Id<"documents"> });
    if (!doc?.storageId) return reply(request, { error: "Arquivo não encontrado." }, 404);
    const blob = await ctx.storage.get(doc.storageId);
    if (!blob) return reply(request, { error: "Arquivo não encontrado." }, 404);
    await ctx.runMutation(internal.documents.recordDownload, { token, id: doc._id });
    const h = headers(request);
    h.set("Content-Type", "application/octet-stream");
    h.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(safeFileName(doc.fileName ?? "documento"))}`);
    h.set("Content-Security-Policy", "default-src 'none'; sandbox");
    return new Response(blob, { headers: h });
  } catch { return reply(request, { error: "Acesso negado." }, 403); }
});
