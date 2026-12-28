import { useEffect } from "react";
import { proxy, ref, useSnapshot } from "valtio";
import {
  clearPersistedPenHandle,
  deleteGmeFromPen,
  isDirectoryPickerSupported,
  loadPersistedPenHandle,
  type PenGmeFile,
  pickPenDirectory,
  queryPenPermission,
  readPenInfo,
  requestPenPermission,
  savePersistedPenHandle,
  scanPenGmeFiles,
  type TiptoiPenInfo,
  writeGmeToPen,
} from "../util/tiptoiPen";

export type PenConnectionStatus =
  "disconnected" | "needs-permission" | "connected";

interface PenState {
  status: PenConnectionStatus;
  directoryName: string | null;
  penInfo: TiptoiPenInfo | null;
  gmeFiles: PenGmeFile[];
  isBusy: boolean;
  handle: FileSystemDirectoryHandle | null;
}

const penState = proxy<PenState>({
  status: "disconnected",
  directoryName: null,
  penInfo: null,
  gmeFiles: [],
  isBusy: false,
  handle: null,
});

let initialized = false;

async function syncFromHandle(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  try {
    const permission = await queryPenPermission(handle);
    if (permission !== "granted") {
      penState.status = "needs-permission";
      penState.directoryName = handle.name;
      penState.penInfo = null;
      penState.gmeFiles = [];
      return false;
    }

    const [penInfo, gmeFiles] = await Promise.all([
      readPenInfo(handle),
      scanPenGmeFiles(handle),
    ]);
    penState.status = "connected";
    penState.directoryName = handle.name;
    penState.penInfo = penInfo;
    penState.gmeFiles = gmeFiles;
    return true;
  } catch {
    // Handle is no longer reachable (pen unplugged/unmounted)
    penState.status = "needs-permission";
    penState.directoryName = handle.name;
    penState.penInfo = null;
    penState.gmeFiles = [];
    return false;
  }
}

async function initPenState() {
  if (initialized || !isDirectoryPickerSupported()) return;
  initialized = true;
  const persisted = await loadPersistedPenHandle();
  if (!persisted) return;
  penState.handle = ref(persisted);
  await syncFromHandle(persisted);
}

async function connect(): Promise<boolean> {
  penState.isBusy = true;
  try {
    const handle = await pickPenDirectory();
    penState.handle = ref(handle);
    await savePersistedPenHandle(handle);
    return await syncFromHandle(handle);
  } finally {
    penState.isBusy = false;
  }
}

async function reconnect(): Promise<boolean> {
  if (!penState.handle) {
    return await connect();
  }
  penState.isBusy = true;
  try {
    const permission = await requestPenPermission(penState.handle);
    if (permission !== "granted") {
      return false;
    }
    return await syncFromHandle(penState.handle);
  } catch {
    return await connect();
  } finally {
    penState.isBusy = false;
  }
}

async function disconnect(): Promise<void> {
  penState.handle = null;
  penState.status = "disconnected";
  penState.directoryName = null;
  penState.penInfo = null;
  penState.gmeFiles = [];
  await clearPersistedPenHandle();
}

async function refresh(): Promise<void> {
  if (!penState.handle) return;
  penState.isBusy = true;
  try {
    await syncFromHandle(penState.handle);
  } finally {
    penState.isBusy = false;
  }
}

async function pushGme(
  fileName: string,
  stream: ReadableStream<Uint8Array>,
): Promise<void> {
  if (!penState.handle || penState.status !== "connected") {
    throw new Error("No tiptoi pen connected");
  }
  penState.isBusy = true;
  try {
    await writeGmeToPen(penState.handle, fileName, stream);
    await syncFromHandle(penState.handle);
  } finally {
    penState.isBusy = false;
  }
}

async function removeGme(fileName: string): Promise<void> {
  if (!penState.handle || penState.status !== "connected") {
    throw new Error("No tiptoi pen connected");
  }
  penState.isBusy = true;
  try {
    await deleteGmeFromPen(penState.handle, fileName);
    await syncFromHandle(penState.handle);
  } finally {
    penState.isBusy = false;
  }
}

export function useTiptoiPen() {
  const snap = useSnapshot(penState);
  const isSupported = isDirectoryPickerSupported();

  useEffect(() => {
    if (!isSupported) return;
    void initPenState();

    const onFocus = () => {
      if (penState.handle) {
        void syncFromHandle(penState.handle);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [isSupported]);

  return {
    isSupported,
    status: snap.status,
    directoryName: snap.directoryName,
    penInfo: snap.penInfo,
    gmeFiles: snap.gmeFiles,
    isBusy: snap.isBusy,
    connect,
    reconnect,
    disconnect,
    refresh,
    pushGme,
    removeGme,
  };
}
