import { getDocument } from "@/lib/firestore";

// A field note's photo, from its bytes in Firestore (cropJournals/{journalId}/noteImages/{id},
// public like the journal). Photos never change: a new photo gets a new id, so browsers keep them.
// The CDN's copy expires weekly, so a photo the farmer deleted doesn't stay up for good.
const ID = /^[A-Za-z0-9]{20}$/;

export async function GET(_request: Request, { params }: RouteContext<"/img/note/[journalId]/[id]">) {
  const { journalId, id } = await params;
  const valid = ID.test(journalId) && /^[A-Za-z0-9]{20}(_sm)?$/.test(id);
  const photo = valid ? (await getDocument(`cropJournals/${journalId}/noteImages/${id}`))?.data : null;
  if (!photo || typeof photo.bytes !== "string" || !/^image\/(webp|jpeg)$/.test(String(photo.mime))) {
    return new Response("Photo not found", { status: 404 });
  }
  return new Response(Buffer.from(photo.bytes, "base64"), {
    headers: {
      "Content-Type": String(photo.mime),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Vercel-CDN-Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
