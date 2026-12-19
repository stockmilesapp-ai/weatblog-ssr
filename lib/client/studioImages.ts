// Images in Firestore as bytes (no Storage), as in the old app (features/images/images.ts):
//   images/{id}     full, longest side up to 1600px
//   images/{id}_sm  small, 400px (post cards)
//   drafts/{postId} imageIds: every upload for the post, so the rules allow it and cleanup finds it
// One batch per upload: all three are written, or none.
import { arrayUnion, Bytes, collection, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore/lite";
import { auth, db } from "@/lib/client/firebase";
import { resizeImage } from "@/lib/client/resizeImage";

export const MAX_FILES = 10;
export const MAX_FILE_MB = 20;

export const smallImageId = (id: string) => `${id}_sm`;

export type UploadedImage = { id: string; width: number; height: number };

/** Splits off files that aren't images, are too big, or are over the per-pick limit */
export function checkImageFiles(files: File[]) {
  const images = files.filter((f) => f.type.startsWith("image/"));
  const fitting = images.filter((f) => f.size <= MAX_FILE_MB * 1024 * 1024);
  const accepted = fitting.slice(0, MAX_FILES);

  const problems: string[] = [];
  if (images.length < files.length) problems.push("Only image files can be added.");
  if (fitting.length < images.length) problems.push(`Images must be ${MAX_FILE_MB} MB or smaller.`);
  if (fitting.length > accepted.length) problems.push(`You can add up to ${MAX_FILES} images at a time.`);
  return { accepted, problems };
}

const toBytes = async (blob: Blob) => Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));

export async function uploadImage(file: File, postId: string): Promise<UploadedImage> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to upload images.");

  const resized = await resizeImage(file);
  const [full, small] = await Promise.all([toBytes(resized.full), toBytes(resized.small)]);
  const id = doc(collection(db, "images")).id;
  const common = { ownerUid: uid, postId, mime: resized.mime, createdAt: serverTimestamp() };

  const batch = writeBatch(db);
  batch.set(doc(db, "images", id), {
    ...common,
    variant: "full",
    width: resized.width,
    height: resized.height,
    bytes: full,
  });
  batch.set(doc(db, "images", smallImageId(id)), { ...common, variant: "small", bytes: small });
  // The draft starts with the first upload; later ones join with arrayUnion
  batch.set(
    doc(db, "drafts", postId),
    { ownerUid: uid, imageIds: arrayUnion(id), updatedAt: serverTimestamp() },
    { merge: true },
  );
  await batch.commit();

  // The bytes are already here: the preview needs no download
  remember(id, resized.full);
  remember(smallImageId(id), resized.small);
  return { id, width: resized.width, height: resized.height };
}

// ---------- the studio's own copies ----------
// /img/{id} reads without signing in, so the rules hide a draft's images from it. The studio reads
// them as their owner instead. Images never change (a new picture is a new id), so a copy never
// goes stale; the promise is kept so one id is downloaded once.
const urls = new Map<string, Promise<string>>();

function remember(id: string, blob: Blob) {
  if (!urls.has(id)) urls.set(id, Promise.resolve(URL.createObjectURL(blob)));
}

async function fetchImageUrl(id: string) {
  const snap = await getDoc(doc(db, "images", id));
  const data = snap.data();
  if (!data || !(data.bytes instanceof Bytes)) throw new Error(`Image not found: ${id}`);
  return URL.createObjectURL(new Blob([new Uint8Array(data.bytes.toUint8Array())], { type: String(data.mime) }));
}

/** images/{id} as a blob: URL for <img src>, read as the signed-in owner */
export function loadImageUrl(id: string): Promise<string> {
  let url = urls.get(id);
  if (!url) {
    url = fetchImageUrl(id);
    urls.set(id, url);
    url.catch(() => urls.delete(id)); // a failed read can be tried again
  }
  return url;
}
