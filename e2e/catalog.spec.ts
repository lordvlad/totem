import { Buffer } from "node:buffer";
import { test, expect } from "@playwright/test";

test.describe("tiptoi Catalog Tab & Manage Files Enrichment", () => {
  test("searches catalog, links Manage files titles to Catalog, and pushes book to mock pen via local CORS proxy", async ({
    page,
  }) => {
    // Intercept local CORS proxy requests so tests never hit external Ravensburger CDN
    await page.route("**/cors-proxy**", async (route) => {
      const fakeGme = new Uint8Array(128);
      new DataView(fakeGme.buffer).setUint32(20, 424, true);
      await route.fulfill({
        status: 200,
        contentType: "application/octet-stream",
        headers: {
          "Content-Length": String(fakeGme.byteLength),
          "Access-Control-Allow-Origin": "*",
        },
        body: Buffer.from(fakeGme),
      });
    });

    await page.addInitScript(() => {
      const files = new Map<string, Uint8Array>();

      // Synthetic .tiptoi.log
      const log = new Uint8Array(64);
      const writeBlock = (text: string, offset: number) => {
        for (let i = 0; i < text.length; i++) {
          log[offset + i] = text.charCodeAt(i);
        }
      };
      writeBlock("SN-CAT-01", 0);
      writeBlock("3203L-V2.2", 16);
      writeBlock("GERMAN", 32);
      writeBlock("3203L", 48);
      files.set(".tiptoi.log", log);

      // Existing official book on pen matching catalog entry Uhr_und_Zeit.gme
      const uhrGme = new Uint8Array(128);
      new DataView(uhrGme.buffer).setUint32(20, 512, true);
      files.set("Uhr_und_Zeit.gme", uhrGme);

      const makeFileHandle = (name: string) => ({
        kind: "file" as const,
        name,
        async getFile() {
          const data = files.get(name) ?? new Uint8Array();
          return new File([data as BlobPart], name);
        },
        async createWritable() {
          const chunks: Uint8Array[] = [];
          return new WritableStream<Uint8Array>({
            write(chunk) {
              chunks.push(new Uint8Array(chunk));
            },
            close() {
              const total = chunks.reduce((s, c) => s + c.length, 0);
              const merged = new Uint8Array(total);
              let offset = 0;
              for (const c of chunks) {
                merged.set(c, offset);
                offset += c.length;
              }
              files.set(name, merged);
            },
          });
        },
      });

      const mockDirHandle = {
        kind: "directory" as const,
        name: "tiptoi",
        async queryPermission() {
          return "granted" as const;
        },
        async requestPermission() {
          return "granted" as const;
        },
        async getFileHandle(name: string, opts?: { create?: boolean }) {
          if (!files.has(name) && !opts?.create) {
            throw new DOMException("Not found", "NotFoundError");
          }
          if (!files.has(name)) {
            files.set(name, new Uint8Array());
          }
          return makeFileHandle(name);
        },
        async removeEntry(name: string) {
          files.delete(name);
        },
        async *values() {
          for (const name of files.keys()) {
            yield makeFileHandle(name);
          }
        },
      };

      (window as unknown as Record<string, unknown>).showDirectoryPicker =
        async () => mockDirHandle;
    });

    await page.goto("/");

    // Connect pen in the dedicated Pen tab (files table is already expanded)
    await page.getByRole("tab", { name: /^pen$/i }).click();
    await page.getByRole("button", { name: /connect tiptoi pen/i }).click();

    // Expanded files table displays catalog title as clickable link with filename underneath
    const titleLink = page.getByRole("button", { name: /Uhr und Zeit/i });
    await expect(titleLink).toBeVisible();
    await expect(page.getByText("Uhr_und_Zeit.gme")).toBeVisible();

    // Clicking the catalog title navigates directly to the Catalog tab focused on that book
    await titleLink.click();
    const catalogTab = page.getByRole("tab", { name: /catalog/i });
    await expect(catalogTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("On pen", { exact: true })).toBeVisible();

    // Search for another book by article number and push it directly to the connected pen
    const searchInput = page.getByLabel(/search catalog/i);
    await searchInput.fill("49301");
    await expect(
      page.getByText(/Liv geht aufs Töpfchen/i).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: /add to tiptoi/i }).first().click();

    // Book is now installed on the mock pen
    await expect(page.getByText("On pen", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: /^pen$/i }).click();
    await expect(page.getByText(/2 GME/)).toBeVisible();
  });
});
