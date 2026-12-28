import { describe, expect, it } from "bun:test";
import {
  findCatalogItemForPenFile,
  getCatalogCategories,
  getCatalogItems,
  searchCatalog,
} from "./catalog";
import { isLocalHost, proxiedUrl } from "./corsProxy";

describe("corsProxy", () => {
  it("uses local /cors-proxy on localhost and Cloudflare Worker proxy on deployed hosts", () => {
    const target =
      "https://ravensburger.cloud/rvwebsite/rvDE/db/applications/Test.gme";
    expect(isLocalHost("localhost")).toBe(true);
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("lordvlad.github.io")).toBe(false);

    expect(proxiedUrl(target, "localhost")).toBe(
      `/cors-proxy?url=${encodeURIComponent(target)}`,
    );
    expect(proxiedUrl(target, "lordvlad.github.io")).toBe(
      `https://odd-tooth-c1ce.waldemar-reusch.workers.dev?url=${encodeURIComponent(target)}`,
    );
  });
});

describe("catalog utilities", () => {
  const items = getCatalogItems();

  it("loads populated catalog items and categories", () => {
    expect(items.length).toBeGreaterThan(200);
    const categories = getCatalogCategories(items);
    expect(categories).toContain("Bücher");
    expect(categories).toContain("Spiele");
  });

  it("matches pen .gme filenames to catalog entries (exact and normalized)", () => {
    const exact = findCatalogItemForPenFile("Uhr_und_Zeit.gme", items);
    expect(exact).toBeDefined();
    expect(exact?.title).toContain("Uhr und Zeit");

    const normalized = findCatalogItemForPenFile("uhr-und-zeit.gme", items);
    expect(normalized?.id).toBe(exact?.id);

    expect(
      findCatalogItemForPenFile("Totem - Custom.gme", items),
    ).toBeUndefined();
  });

  it("searches by multi-token query, article number, and category", () => {
    const byArticle = searchCatalog(items, "49301");
    expect(byArticle.length).toBeGreaterThanOrEqual(1);
    expect(byArticle[0].articleNumbers).toContain("49301");

    const byCategory = searchCatalog(items, "uhr", "Bücher");
    expect(byCategory.length).toBeGreaterThanOrEqual(1);
    expect(byCategory.every((i) => i.category === "Bücher")).toBe(true);
  });
});
