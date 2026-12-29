const MIME_BY_EXT: Record<string, string> = {
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  webm: "audio/webm",
};

export function formatDuration(seconds: number | undefined | null): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function getAudioDurationFromBytes(
  data: Uint8Array,
  fileName?: string,
): Promise<number | undefined> {
  if (typeof Audio === "undefined" || typeof URL === "undefined") {
    return Promise.resolve(undefined);
  }

  const ext = fileName?.toLowerCase().split(".").pop() ?? "";
  const type = MIME_BY_EXT[ext] ?? "audio/mpeg";
  const blob = new Blob([data as BlobPart], { type });
  const url = URL.createObjectURL(blob);

  const { promise, resolve } = Promise.withResolvers<number | undefined>();
  const audio = new Audio();
  audio.preload = "metadata";

  let settled = false;
  const finish = (duration: number | undefined) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    audio.removeEventListener("loadedmetadata", onLoaded);
    audio.removeEventListener("error", onError);
    audio.src = "";
    URL.revokeObjectURL(url);
    resolve(duration);
  };

  const onLoaded = () => {
    finish(
      Number.isFinite(audio.duration) && audio.duration >= 0
        ? audio.duration
        : undefined,
    );
  };
  const onError = () => finish(undefined);

  const timer = setTimeout(() => finish(undefined), 5000);
  audio.addEventListener("loadedmetadata", onLoaded);
  audio.addEventListener("error", onError);
  audio.src = url;

  return promise;
}
