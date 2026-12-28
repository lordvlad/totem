import { del, get, set } from "idb-keyval";

const PEN_HANDLE_KEY = "tiptoi:pen-directory-handle";
const TIPTOI_LOG_FILENAME = ".tiptoi.log";
const TIPTOI_LOG_MIN_SIZE = 64;
const GME_HEADER_READ_SIZE = 96;
const GME_PRODUCT_ID_OFFSET = 20;
const GME_VERSION_OFFSET = 82;
const GME_VERSION_LENGTH = 8;

export interface TiptoiPenInfo {
  serial: string;
  firmware: string;
  language: string;
  mcu: string;
}

export interface PenGmeFile {
  fileName: string;
  productId: number | null;
  version: string;
  size: number;
}

export interface PenStorageUsage {
  gmeBytes: number;
  totalUsedBytes: number;
  fileCount: number;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface DirectoryPickerOptions {
  id?: string;
  mode?: "read" | "readwrite";
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (
    options?: DirectoryPickerOptions,
  ) => Promise<FileSystemDirectoryHandle>;
}

export function isDirectoryPickerSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "showDirectoryPicker" in window &&
    typeof (window as WindowWithDirectoryPicker).showDirectoryPicker ===
      "function"
  );
}

function decodeAsciiBlock(
  bytes: Uint8Array,
  start: number,
  end: number,
): string {
  let text = "";
  for (let i = start; i < end && i < bytes.length; i++) {
    const code = bytes[i];
    if (code === 0) break;
    text += String.fromCharCode(code);
  }
  return text.trim();
}

/**
 * Parses the 64-byte `.tiptoi.log` file present in the root of a tiptoi pen:
 * 4 x 16-byte ASCII blocks: serial, firmware descriptor, language, MCU type.
 */
export function parseTiptoiLog(bytes: Uint8Array): TiptoiPenInfo | null {
  if (bytes.byteLength < TIPTOI_LOG_MIN_SIZE) return null;
  return {
    serial: decodeAsciiBlock(bytes, 0, 16),
    firmware: decodeAsciiBlock(bytes, 16, 32),
    language: decodeAsciiBlock(bytes, 32, 48),
    mcu: decodeAsciiBlock(bytes, 48, 64),
  };
}

/**
 * Extracts Product ID (uint32 LE at offset 20) and version/date string
 * (8-byte ASCII at offset 82) from the first 96 bytes of a `.gme` file.
 */
export function parseGmeHeader(bytes: Uint8Array): {
  productId: number | null;
  version: string;
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const productId =
    bytes.byteLength >= GME_PRODUCT_ID_OFFSET + 4
      ? view.getUint32(GME_PRODUCT_ID_OFFSET, true)
      : null;
  const version =
    bytes.byteLength >= GME_VERSION_OFFSET + GME_VERSION_LENGTH
      ? decodeAsciiBlock(
          bytes,
          GME_VERSION_OFFSET,
          GME_VERSION_OFFSET + GME_VERSION_LENGTH,
        )
      : "";
  return { productId, version };
}

/**
 * Sanitizes a filename for FAT32 volumes used by tiptoi pens.
 */
const FAT32_FORBIDDEN = new Set('<>:"/\\|?*');

export function sanitizeFat32FileName(name: string): string {
  let out = "";
  for (const ch of name) {
    const code = ch.charCodeAt(0);
    out += code < 0x20 || FAT32_FORBIDDEN.has(ch) ? "_" : ch;
  }
  const cleaned = out.replace(/[. ]+$/g, "").trim();
  return cleaned.length > 0 ? cleaned : "Totem";
}

export function findProductIdCollision(
  gmeFiles: readonly PenGmeFile[],
  productId: number,
): PenGmeFile | undefined {
  return gmeFiles.find((file) => file.productId === productId);
}

export function suggestFreeProductId(
  gmeFiles: readonly PenGmeFile[],
  preferredStart = 900,
  min = 1,
  max = 999,
): number | null {
  const used = new Set<number>();
  for (const file of gmeFiles) {
    if (file.productId !== null) {
      used.add(file.productId);
    }
  }
  for (let id = preferredStart; id <= max; id++) {
    if (!used.has(id)) return id;
  }
  for (let id = min; id < preferredStart; id++) {
    if (!used.has(id)) return id;
  }
  return null;
}

export async function pickPenDirectory(): Promise<FileSystemDirectoryHandle> {
  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker;
  if (typeof picker !== "function") {
    throw new Error("Directory picker is not supported in this browser");
  }
  return await picker({ id: "tiptoi-pen", mode: "readwrite" });
}

export async function queryPenPermission(
  dirHandle: FileSystemDirectoryHandle,
): Promise<PermissionState> {
  if (typeof dirHandle.queryPermission === "function") {
    return await dirHandle.queryPermission({ mode: "readwrite" });
  }
  return "granted";
}

export async function requestPenPermission(
  dirHandle: FileSystemDirectoryHandle,
): Promise<PermissionState> {
  if (typeof dirHandle.requestPermission === "function") {
    return await dirHandle.requestPermission({ mode: "readwrite" });
  }
  return "granted";
}

export async function readPenInfo(
  dirHandle: FileSystemDirectoryHandle,
): Promise<TiptoiPenInfo | null> {
  try {
    const fileHandle = await dirHandle.getFileHandle(TIPTOI_LOG_FILENAME);
    const file = await fileHandle.getFile();
    const buffer = await file.arrayBuffer();
    return parseTiptoiLog(new Uint8Array(buffer));
  } catch {
    return null;
  }
}

async function sumDirectoryBytes(
  dirHandle: FileSystemDirectoryHandle,
  depth: number,
): Promise<{ bytes: number; count: number }> {
  if (depth > 2 || typeof dirHandle.values !== "function") {
    return { bytes: 0, count: 0 };
  }
  let bytes = 0;
  let count = 0;
  for await (const entry of dirHandle.values()) {
    if (entry.kind === "file") {
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        bytes += file.size;
        count += 1;
      } catch {
        // Skip unreadable entries
      }
    } else if (entry.kind === "directory") {
      try {
        const sub = await sumDirectoryBytes(
          entry as FileSystemDirectoryHandle,
          depth + 1,
        );
        bytes += sub.bytes;
        count += sub.count;
      } catch {
        // Skip unreadable subdirectories
      }
    }
  }
  return { bytes, count };
}

export async function scanPenContents(
  dirHandle: FileSystemDirectoryHandle,
): Promise<{ gmeFiles: PenGmeFile[]; usage: PenStorageUsage }> {
  if (typeof dirHandle.values !== "function") {
    return {
      gmeFiles: [],
      usage: { gmeBytes: 0, totalUsedBytes: 0, fileCount: 0 },
    };
  }

  const gmeFiles: PenGmeFile[] = [];
  let gmeBytes = 0;
  let totalUsedBytes = 0;
  let fileCount = 0;

  for await (const entry of dirHandle.values()) {
    if (entry.kind === "file") {
      try {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        totalUsedBytes += file.size;
        fileCount += 1;

        if (entry.name.toLowerCase().endsWith(".gme")) {
          const slice = await file.slice(0, GME_HEADER_READ_SIZE).arrayBuffer();
          const { productId, version } = parseGmeHeader(new Uint8Array(slice));
          gmeBytes += file.size;
          gmeFiles.push({
            fileName: entry.name,
            productId,
            version,
            size: file.size,
          });
        }
      } catch {
        // Skip unreadable files
      }
    } else if (entry.kind === "directory") {
      try {
        const sub = await sumDirectoryBytes(
          entry as FileSystemDirectoryHandle,
          1,
        );
        totalUsedBytes += sub.bytes;
        fileCount += sub.count;
      } catch {
        // Skip unreadable subdirectories
      }
    }
  }

  gmeFiles.sort((a, b) => a.fileName.localeCompare(b.fileName));
  return {
    gmeFiles,
    usage: { gmeBytes, totalUsedBytes, fileCount },
  };
}

export async function scanPenGmeFiles(
  dirHandle: FileSystemDirectoryHandle,
): Promise<PenGmeFile[]> {
  const { gmeFiles } = await scanPenContents(dirHandle);
  return gmeFiles;
}

export async function writeGmeToPen(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
  stream: ReadableStream<Uint8Array>,
): Promise<void> {
  const safeName = fileName.toLowerCase().endsWith(".gme")
    ? `${sanitizeFat32FileName(fileName.slice(0, -4))}.gme`
    : `${sanitizeFat32FileName(fileName)}.gme`;
  const fileHandle = await dirHandle.getFileHandle(safeName, { create: true });
  const writable = await fileHandle.createWritable();
  await stream.pipeTo(writable);
}

export async function deleteGmeFromPen(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
): Promise<void> {
  await dirHandle.removeEntry(fileName);
}

export async function savePersistedPenHandle(
  dirHandle: FileSystemDirectoryHandle,
): Promise<void> {
  try {
    await set(PEN_HANDLE_KEY, dirHandle);
  } catch {
    // Persistence is best-effort (e.g. private browsing or non-cloneable test mocks)
  }
}

export async function loadPersistedPenHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const handle = await get<FileSystemDirectoryHandle>(PEN_HANDLE_KEY);
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function clearPersistedPenHandle(): Promise<void> {
  try {
    await del(PEN_HANDLE_KEY);
  } catch {
    // Ignore storage errors on disconnect
  }
}
