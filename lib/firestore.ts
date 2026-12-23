import "server-only";
import { firebaseConfig } from "./firebaseConfig";

type Value = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  bytesValue?: string;
  arrayValue?: { values?: Value[] };
  mapValue?: { fields?: Record<string, Value> };
};

type RawDoc = { name: string; fields?: Record<string, Value> };

/** path: below "documents/", set on batch reads */
export type Doc = { id: string; data: Record<string, unknown>; path?: string };

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const root = `${emulator ? `http://${emulator}` : "https://firestore.googleapis.com"}/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

function decode(value: Value): unknown {
  if (value.integerValue !== undefined) return Number(value.integerValue);
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(decode);
  if (value.mapValue) return decodeFields(value.mapValue.fields);
  return value.stringValue ?? value.doubleValue ?? value.booleanValue ?? value.timestampValue ?? value.bytesValue ?? null;
}

function decodeFields(fields: Record<string, Value> = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decode(value)]));
}

const toDoc = (raw: RawDoc): Doc => ({ id: raw.name.split("/").pop()!, data: decodeFields(raw.fields) });

/** Reads as a signed-out visitor, so the rules decide what is public. Null when missing or private. */
export async function getDocument(path: string): Promise<Doc | null> {
  const res = await fetch(`${root}/${path}?key=${firebaseConfig.apiKey}`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Firestore read failed: ${res.status}`);
  return toDoc(await res.json());
}

/** Every document in a collection (top-level or under a document), up to `pageSize`, as a signed-out visitor */
export async function listDocuments(collection: string, pageSize: number): Promise<Doc[]> {
  const res = await fetch(`${root}/${collection}?pageSize=${pageSize}&key=${firebaseConfig.apiKey}`);
  if (!res.ok) throw new Error(`Firestore list failed: ${res.status}`);
  const body: { documents?: RawDoc[] } = await res.json();
  return (body.documents ?? []).map(toDoc);
}

export async function queryPosts(
  equals: Record<string, string>,
  { newestFirst = false, limit }: { newestFirst?: boolean; limit: number },
): Promise<Doc[]> {
  const res = await fetch(`${root}:runQuery?key=${firebaseConfig.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "posts" }],
        where: {
          compositeFilter: {
            op: "AND",
            filters: Object.entries(equals).map(([fieldPath, stringValue]) => ({
              fieldFilter: { field: { fieldPath }, op: "EQUAL", value: { stringValue } },
            })),
          },
        },
        ...(newestFirst && { orderBy: [{ field: { fieldPath: "publishedAt" }, direction: "DESCENDING" }] }),
        limit,
      },
    }),
  });
  if (!res.ok) throw new Error(`Firestore query failed: ${res.status}`);
  const rows: { document?: RawDoc }[] = await res.json();
  return rows.flatMap((row) => (row.document ? [toDoc(row.document)] : []));
}

/** The newest documents of a top-level collection by one field, as a signed-out visitor */
export async function queryNewest(collection: string, field: string, limit: number): Promise<Doc[]> {
  const res = await fetch(`${root}:runQuery?key=${firebaseConfig.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        orderBy: [{ field: { fieldPath: field }, direction: "DESCENDING" }],
        limit,
      },
    }),
  });
  if (!res.ok) throw new Error(`Firestore query failed: ${res.status}`);
  const rows: { document?: RawDoc }[] = await res.json();
  return rows.flatMap((row) => (row.document ? [toDoc(row.document)] : []));
}

/** Several documents by path in one request, as a signed-out visitor. Missing or private ones are left out. */
export async function getDocuments(paths: string[]): Promise<Doc[]> {
  if (!paths.length) return [];
  const prefix = root.slice(root.indexOf("/projects/") + 1);
  const res = await fetch(`${root}:batchGet?key=${firebaseConfig.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ documents: paths.map((p) => `${prefix}/${p}`) }),
  });
  if (!res.ok) throw new Error(`Firestore batch read failed: ${res.status}`);
  const rows: { found?: RawDoc }[] = await res.json();
  return rows.flatMap((row) => (row.found ? [{ ...toDoc(row.found), path: row.found.name.split("/documents/")[1] }] : []));
}
