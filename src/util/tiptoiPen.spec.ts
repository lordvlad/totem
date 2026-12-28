import { describe, expect, it } from "bun:test";
import {
  findProductIdCollision,
  parseGmeHeader,
  parseTiptoiLog,
  sanitizeFat32FileName,
  suggestFreeProductId,
  type PenGmeFile,
} from "./tiptoiPen";

function makeBlock(text: string): Uint8Array {
  const block = new Uint8Array(16);
  for (let i = 0; i < Math.min(16, text.length); i++) {
    block[i] = text.charCodeAt(i);
  }
  return block;
}

describe("tiptoiPen utilities", () => {
  describe("parseTiptoiLog", () => {
    it("parses a 64-byte .tiptoi.log into 4 blocks", () => {
      const log = new Uint8Array(64);
      log.set(makeBlock("001122334455"), 0);
      log.set(makeBlock("3203L-V2.0"), 16);
      log.set(makeBlock("GERMAN"), 32);
      log.set(makeBlock("3203L"), 48);

      expect(parseTiptoiLog(log)).toEqual({
        serial: "001122334455",
        firmware: "3203L-V2.0",
        language: "GERMAN",
        mcu: "3203L",
      });
    });

    it("returns null for truncated input", () => {
      expect(parseTiptoiLog(new Uint8Array(32))).toBeNull();
    });
  });

  describe("parseGmeHeader", () => {
    it("reads little-endian uint32 productId at offset 20 and 8-byte ASCII version at offset 82", () => {
      const header = new Uint8Array(96);
      const view = new DataView(header.buffer);
      view.setUint32(20, 901, true);
      const version = "20261228";
      for (let i = 0; i < version.length; i++) {
        header[82 + i] = version.charCodeAt(i);
      }

      expect(parseGmeHeader(header)).toEqual({
        productId: 901,
        version: "20261228",
      });
    });

    it("handles short buffers gracefully", () => {
      expect(parseGmeHeader(new Uint8Array(10))).toEqual({
        productId: null,
        version: "",
      });
    });
  });

  describe("sanitizeFat32FileName", () => {
    it("replaces FAT32 disallowed characters and trims trailing dots/spaces", () => {
      expect(sanitizeFat32FileName('My:Book/1*? "test"... ')).toBe(
        "My_Book_1__ _test_",
      );
      expect(sanitizeFat32FileName("   ")).toBe("Totem");
    });
  });

  describe("product ID collision and suggestion", () => {
    const files: PenGmeFile[] = [
      { fileName: "BookA.gme", productId: 900, version: "20260101", size: 100 },
      { fileName: "BookB.gme", productId: 901, version: "20260102", size: 200 },
    ];

    it("detects colliding product IDs", () => {
      expect(findProductIdCollision(files, 900)?.fileName).toBe("BookA.gme");
      expect(findProductIdCollision(files, 905)).toBeUndefined();
    });

    it("suggests first unused product ID starting from preferredStart", () => {
      expect(suggestFreeProductId(files, 900)).toBe(902);
      expect(suggestFreeProductId([], 900)).toBe(900);
    });
  });
});
