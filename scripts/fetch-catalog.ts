import { writeFile } from "node:fs/promises";

const ROOT_PAGE_PATH = encodeURIComponent(
  encodeURIComponent("tiptoi®/tiptoi®_Audiodateien"),
);
const API_BASE = "https://service.ravensburger.de/@api/deki/pages";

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

interface SubpageEntry {
  "@id": string;
  title: string;
  "uri.ui": string;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function cleanCategory(title: string): string {
  return title.replace(/^Audiodateien\s+(?:zu\s+)?tiptoi®\s*/i, "").trim();
}

function cleanProductTitle(title: string): string {
  return title
    .replace(/^tiptoi®\s*Audiodatei\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractArticleNumbers(title: string): string[] {
  const matches = title.match(/\b\d{5}\b/g);
  return matches ? [...new Set(matches)] : [];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractGmeAndImage(html: string): {
  gmeUrl: string | null;
  imageUrl: string | undefined;
} {
  const gmeMatch = html.match(/href="(https:\/\/[^"]+\.gme(?:\?[^"]*)?)"/i);
  const gmeUrl = gmeMatch ? decodeHtmlEntities(gmeMatch[1]) : null;
  const imgMatch = html.match(
    /<img[^>]+src="(https:\/\/service\.ravensburger\.de\/@api\/deki\/files\/[^"]+)"/i,
  );
  const imageUrl = imgMatch ? decodeHtmlEntities(imgMatch[1]) : undefined;
  return { gmeUrl, imageUrl };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return (await res.json()) as T;
}

async function fetchSubpages(pageIdOrPath: string): Promise<SubpageEntry[]> {
  const url = `${API_BASE}/${pageIdOrPath}/subpages?dream.out.format=json&limit=all`;
  const data = await fetchJson<{
    "page.subpage"?: SubpageEntry | SubpageEntry[];
  }>(url);
  return asArray(data["page.subpage"]);
}

async function fetchPageHtml(pageId: string): Promise<string> {
  const url = `${API_BASE}/${pageId}/contents?dream.out.format=json`;
  const data = await fetchJson<{ body?: string | string[] }>(url);
  if (Array.isArray(data.body)) return data.body.join("\n");
  return data.body ?? "";
}

async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await fn(items[idx]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

const topLevel = await fetchSubpages(`=${ROOT_PAGE_PATH}`);
const candidates: Array<{ entry: SubpageEntry; category: string }> = [];

for (const page of topLevel) {
  const children = await fetchSubpages(page["@id"]);
  if (children.length > 0) {
    const category = cleanCategory(page.title);
    for (const child of children) {
      candidates.push({ entry: child, category });
    }
  } else if (/tiptoi/i.test(page.title)) {
    candidates.push({ entry: page, category: "Sonstige" });
  }
}

console.log(`Scanning ${candidates.length} catalog pages...`);

const parsed = await mapConcurrent(
  candidates,
  12,
  async ({ entry, category }) => {
    try {
      const html = await fetchPageHtml(entry["@id"]);
      const { gmeUrl, imageUrl } = extractGmeAndImage(html);
      if (!gmeUrl) return null;

      const urlPath = new URL(gmeUrl).pathname;
      const gmeFileName = decodeURIComponent(
        urlPath.slice(urlPath.lastIndexOf("/") + 1),
      );
      const title = cleanProductTitle(entry.title);

      const item: CatalogItem = {
        id: entry["@id"],
        title,
        category,
        articleNumbers: extractArticleNumbers(entry.title),
        gmeUrl,
        gmeFileName,
        ...(imageUrl ? { imageUrl } : {}),
        sourceUrl: entry["uri.ui"],
      };
      return item;
    } catch (err) {
      console.warn(`Skipping page ${entry["@id"]} (${entry.title}):`, err);
      return null;
    }
  },
);

const seenIds = new Set<string>();
const items: CatalogItem[] = [];
for (const item of parsed) {
  if (!item || seenIds.has(item.id)) continue;
  seenIds.add(item.id);
  items.push(item);
}

items.sort((a, b) => a.title.localeCompare(b.title, "de"));

const output = {
  generatedAt: new Date().toISOString(),
  items,
};

await writeFile(
  "src/data/catalog.json",
  `${JSON.stringify(output, null, 2)}\n`,
  "utf8",
);
console.log(`Wrote ${items.length} catalog items to src/data/catalog.json`);
