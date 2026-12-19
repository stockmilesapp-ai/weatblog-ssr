import { getDocument } from "@/lib/firestore";

// Images are stored as bytes in Firestore and never change: a new picture gets a new id.
// The CDN copy expires weekly so pictures from unpublished posts don't stay up for good.
export async function GET(_request: Request, { params }: RouteContext<"/img/[id]">) {
  const { id } = await params;
  const image = /^[A-Za-z0-9]{20}(_sm)?$/.test(id) ? (await getDocument(`images/${id}`))?.data : null;
  if (!image || typeof image.bytes !== "string" || !/^image\/(webp|jpeg)$/.test(String(image.mime))) {
    return new Response("Image not found", { status: 404 });
  }
  return new Response(Buffer.from(image.bytes, "base64"), {
    headers: {
      "Content-Type": String(image.mime),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, durable, max-age=604800, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
