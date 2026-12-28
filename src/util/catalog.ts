import catalogJson from "../data/catalog.json";
import { proxiedUrl } from "./corsProxy";

export interface CatalogItem {
  id: string;
  title: string;
  category: string;
  articleNumbers: string[];
  gmeUrl: string;
  gmeFileName: string;
  imageUrl?: string;
  sourceUrl: string;
}

const ALL_ITEMS: readonly CatalogItem[] = catalogJson.items as CatalogItem[];

export function getCatalogItems(): readonly CatalogItem[] {
  return ALL_ITEMS;
}

export function getCatalogCategories(
  items: readonly CatalogItem[] = ALL_ITEMS,
): string[] {
  const cats = new Set<string>();
  for (const item of items) {
    if (item.category) cats.add(item.category);
  }
  return [...cats].sort((a, b) => a.localeCompare(b, "de"));
}

function normalizeFileKey(fileName: string): string {
  return fileName
    .toLowerCase()
    .replace(/\.gme$/i, "")
    .replace(/[^a-z0-9]/g, "");
}

export function findCatalogItemForPenFile(
  fileName: string,
  items: readonly CatalogItem[] = ALL_ITEMS,
): CatalogItem | undefined {
  const lower = fileName.toLowerCase();
  const exact = items.find((item) => item.gmeFileName.toLowerCase() === lower);
  if (exact) return exact;

  const norm = normalizeFileKey(fileName);
  if (!norm) return undefined;
  return items.find((item) => normalizeFileKey(item.gmeFileName) === norm);
}

export function searchCatalog(
  items: readonly CatalogItem[],
  query: string,
  category?: string | null,
): CatalogItem[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return items.filter((item) => {
    if (category && item.category !== category) return false;
    if (tokens.length === 0) return true;
    const haystack = [
      item.title,
      item.category,
      item.gmeFileName,
      ...item.articleNumbers,
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export async function fetchCatalogGmeStream(
  gmeUrl: string,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const url = proxiedUrl(gmeUrl);
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Download failed (HTTP ${res.status})`);
  }
  if (!res.body) {
    throw new Error("Response body is empty");
  }

  const total = Number(res.headers.get("content-length") ?? "0") || 0;
  let loaded = 0;

  const tracker = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      loaded += chunk.byteLength;
      onProgress?.(loaded, total);
      controller.enqueue(chunk);
    },
  });

  return res.body.pipeThrough(tracker);
}
