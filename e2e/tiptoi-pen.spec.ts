import { test, expect } from "@playwright/test";

test.describe("tiptoi Pen Direct Push", () => {
  test("hides pen connect hint on Downloads and shows unsupported notice on Pen tab when showDirectoryPicker is unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      // Simulate Firefox/Safari without File System Access directory picker
      delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    });

    await page.goto("/");
    await page.getByRole("tab", { name: /download/i }).click();

    await expect(page.getByTestId("pen-connect-hint")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /save to tiptoi/i }),
    ).toBeVisible();

    await page.getByRole("tab", { name: /^pen$/i }).click();
    await expect(page.getByTestId("pen-unsupported")).toBeVisible();
  });

  test("connects to mock tiptoi pen, shows metadata, resolves ID collision, and manages files", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const files = new Map<string, Uint8Array>();

      // Build synthetic 64-byte .tiptoi.log
      const log = new Uint8Array(64);
      const writeBlock = (text: string, offset: number) => {
        for (let i = 0; i < text.length; i++) {
          log[offset + i] = text.charCodeAt(i);
        }
      };
      writeBlock("SN-TEST-01", 0);
      writeBlock("3203L-V2.1", 16);
      writeBlock("GERMAN", 32);
      writeBlock("3203L", 48);
      files.set(".tiptoi.log", log);

      // Build synthetic existing GME with productId = 900 (Totem's default)
      const gme = new Uint8Array(128);
      new DataView(gme.buffer).setUint32(20, 900, true);
      const ver = "20261228";
      for (let i = 0; i < ver.length; i++) {
        gme[82 + i] = ver.charCodeAt(i);
      }
      files.set("ExistingBook.gme", gme);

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

    // Downloads tab shows connect hint when disconnected and opens Pen tab
    await page.getByRole("tab", { name: /download/i }).click();
    await expect(page.getByTestId("pen-connect-hint")).toBeVisible();
    await page.getByRole("button", { name: /open pen tab/i }).click();

    // Pen tab shows connection card
    await expect(page.getByTestId("pen-status-card")).toBeVisible();
    await page.getByRole("button", { name: /connect tiptoi pen/i }).click();

    // Connected state with pen info, disk usage, and always-expanded files table
    await expect(page.getByText("GERMAN · 3203L-V2.1 · 3203L")).toBeVisible();
    await expect(page.getByTestId("pen-disk-usage")).toBeVisible();
    await expect(page.getByText(/1 GME/)).toBeVisible();
    await expect(page.getByTestId("pen-files-table")).toBeVisible();
    await expect(page.getByText("ExistingBook.gme")).toBeVisible();

    // Downloads tab primary button switches to Push to tiptoi and hides connect hint
    await page.getByRole("tab", { name: /download/i }).click();
    await expect(page.getByTestId("pen-connect-hint")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /push to tiptoi/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /save as file/i }),
    ).toBeVisible();

    // Set Product ID to 900 in Settings to trigger collision with ExistingBook.gme
    await page.getByRole("tab", { name: /settings/i }).click();
    const productIdInput = page
      .locator(".mantine-Grid-root", { hasText: "Product ID" })
      .locator("input")
      .first();
    await productIdInput.fill("900");
    await page.waitForTimeout(400);
    await expect(page.getByText(/ExistingBook\.gme/)).toBeVisible();

    // Switch back to Pen tab and verify collision alert + auto-pick + delete
    await page.getByRole("tab", { name: /^pen$/i }).click();
    await expect(page.getByTestId("pen-product-id-collision")).toBeVisible();
    await expect(page.getByText(/ExistingBook\.gme/).first()).toBeVisible();

    // Auto-pick free ID clears the collision
    await page.getByRole("button", { name: /auto-pick free id/i }).click();
    await expect(page.getByTestId("pen-product-id-collision")).toHaveCount(0);

    // Delete ExistingBook.gme directly from the expanded files table
    await page
      .getByRole("button", { name: /delete ExistingBook\.gme/i })
      .click();
    await expect(page.getByText(/0 GME/)).toBeVisible();
  });
});
