import "@mantine/dropzone/styles.css";

import {
  ActionIcon,
  Button,
  Card,
  Checkbox,
  Code,
  em,
  Group,
  Image,
  ImageProps,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { Dropzone } from "@mantine/dropzone";
import { useMediaQuery } from "@mantine/hooks";
import { get } from "idb-keyval";
import { useCallback, useEffect, KeyboardEvent, useState } from "react";
import { Editable } from "../components/Editable/Editable";
import { CirclePower } from "../components/icons/CirclePower";
import Trash from "../components/icons/Trash";
import { useSelection } from "../hooks/selection";
import { getProjectKey } from "../hooks/useCurrentProject";
import { useI18n } from "../hooks/useI18n";
import { useLibrary } from "../hooks/useLibrary";
import { useOptions } from "../hooks/useOptions";
import {
  formatDuration,
  getAudioDurationFromBytes,
} from "../util/audioDuration";
import { Track } from "../util/mp3/track";
import { pd } from "../util/preventDefault";

const durationCache = new Map<string, number>();

type AlbumArtProps = ImageProps & {
  width?: number;
  height?: number;
  track: Track;
};
export function AlbumArt({ track: { title, art }, ...props }: AlbumArtProps) {
  if (!art) return null;
  const { mimetype, data } = art;
  const url = `data:${mimetype};base64,${btoa(String.fromCharCode(...new Uint8Array(data)))}`;
  return <Image src={url} alt={title} {...props} />;
}

export function AudioPanel() {
  const { onDrop } = useLibrary("isLoading");
  const [isOver, setOver] = useState(false);
  return (
    <Dropzone
      enablePointerEvents
      activateOnClick={false}
      onDragOver={() => setOver(true)}
      onDragLeave={() => setOver(false)}
      onAbort={() => setOver(false)}
      onDrop={async (items) =>
        await onDrop(items as unknown as DataTransferItem[])
      }
    >
      <AudioPanelInner isOver={isOver} />
    </Dropzone>
  );
}

function AudioPanelInner({ isOver }: { isOver: boolean }) {
  const i18n = useI18n();
  const isMobile = useMediaQuery(`(max-width: ${em(750)})`);
  const { remove, value: tracks, update } = useLibrary("tracks");
  const [options, setOptions] = useOptions();
  const [durations, setDurations] = useState<Record<string, number>>(() =>
    Object.fromEntries(durationCache),
  );

  const { selected, toggle, reset, select } = useSelection();

  useEffect(() => {
    let cancelled = false;
    const missing = tracks.filter(
      (t) =>
        t.uuid &&
        t.duration == null &&
        !durationCache.has(t.uuid) &&
        durations[t.uuid] == null,
    );
    if (missing.length === 0) return;

    void (async () => {
      for (const track of missing) {
        if (cancelled) return;
        const data =
          (await get<Uint8Array>(getProjectKey(`data:${track.uuid}`))) ??
          (await get<Uint8Array>(`data:${track.uuid}`));
        if (!data || cancelled) continue;
        const seconds = await getAudioDurationFromBytes(data, track.fileName);
        if (seconds != null && !cancelled) {
          durationCache.set(track.uuid, seconds);
          setDurations((prev) => ({ ...prev, [track.uuid]: seconds }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tracks, durations]);

  const onEscape = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    (
      target.parentElement?.parentElement?.parentElement?.firstChild?.firstChild
        ?.firstChild as HTMLElement
    ).focus();
  };

  const onRowKey = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    try {
      switch (e.key) {
        case "j":
          (
            target.parentElement?.parentElement?.parentElement?.parentElement
              ?.nextSibling?.firstChild?.firstChild?.firstChild as HTMLElement
          ).focus();
          break;
        case "k":
          (
            target.parentElement?.parentElement?.parentElement?.parentElement
              ?.previousSibling?.firstChild?.firstChild
              ?.firstChild as HTMLElement
          ).focus();
          break;
        case "Escape":
          e.stopPropagation();
          e.preventDefault();
          target.blur();
          return false;
      }
    } catch (err) {
      console.warn(err);
    }
  };

  const renderTitle = (track: Track) => (
    <Editable
      text={track.title ?? ""}
      placeholder={i18n`unknown`}
      onEscape={onEscape}
      onChange={(title) => update(Object.assign(track, { title }))}
    />
  );
  const renderArtist = (track: Track) => (
    <Editable
      text={track.artist ?? ""}
      placeholder={i18n`unknown`}
      onEscape={onEscape}
      onChange={(artist) => update(Object.assign(track, { artist }))}
    />
  );
  const renderAlbum = (track: Track) => (
    <Editable
      text={track.album ?? ""}
      placeholder={i18n`unknown`}
      onEscape={onEscape}
      onChange={(album) => update(Object.assign(track, { album }))}
    />
  );

  const renderAction = useCallback(
    (track: Track, idx: number) => {
      const isPowerOnSound = options.powerOnSoundIndex === idx;

      return (
        <Group gap="xs" justify="flex-end" wrap="nowrap">
          <Tooltip
            label={
              isPowerOnSound
                ? i18n`Remove as power-on sound`
                : i18n`Set as power-on sound`
            }
          >
            <ActionIcon
              color={isPowerOnSound ? "green" : "gray"}
              variant={isPowerOnSound ? "filled" : "subtle"}
              onClick={pd(() =>
                setOptions({ powerOnSoundIndex: isPowerOnSound ? null : idx }),
              )}
            >
              <CirclePower height="16pt" width="16pt" />
            </ActionIcon>
          </Tooltip>
          <Button
            color="red"
            fz="xs"
            onClick={pd(() => {
              // If removing the power-on sound track, clear the powerOnSoundIndex
              if (isPowerOnSound) {
                setOptions({ powerOnSoundIndex: null });
              } else if (
                options.powerOnSoundIndex !== null &&
                options.powerOnSoundIndex > idx
              ) {
                // If removing a track before the power-on sound, decrement the index
                setOptions({
                  powerOnSoundIndex: options.powerOnSoundIndex - 1,
                });
              }
              remove(track);
            })}
            leftSection={<Trash height="12pt" width="12pt" />}
          >
            {i18n`Remove`}
          </Button>
        </Group>
      );
    },
    [options.powerOnSoundIndex, i18n, setOptions],
  );

  const renderCheckbox = useCallback(
    (idx: number) => (
      <Checkbox
        onKeyDown={onRowKey}
        onChange={() => toggle(idx)}
        checked={selected.has(idx)}
      />
    ),
    [selected],
  );

  if (tracks.length === 0) {
    return (
      <Card shadow="md" color={isOver ? "green" : undefined}>
        <Title
          order={4}
          my={0}
        >{i18n`Your music files will show up here`}</Title>
        <Text>
          {i18n`Use the`} <Code>{i18n`Choose Files`}</Code>{" "}
          {i18n`button to pick some files or simply drag-and-drop them on this card`}
          .
        </Text>
      </Card>
    );
  }

  const label = (
    <Checkbox
      onChange={(e: any) => {
        if (e.target.checked) {
          select(...tracks.map((_, idx) => idx));
        } else {
          reset();
        }
      }}
    />
  );

  if (isMobile) {
    return (
      <Stack gap="xs" data-testid="audio-mobile-list">
        <Group justify="space-between" px="xs">
          {label}
          <Text size="xs" c="dimmed">
            {tracks.length}
          </Text>
        </Group>
        {tracks.map((track, idx) => (
          <Paper
            key={track.uuid || `${track.artist}-${track.album}-${track.title}`}
            withBorder
            p="xs"
            radius="sm"
          >
            <Stack gap="xs">
              <Group justify="space-between" wrap="nowrap" gap="xs">
                <Group gap="xs" wrap="nowrap">
                  {renderCheckbox(idx)}
                  <Text size="xs" c="dimmed" fw={600}>
                    #{idx}
                  </Text>
                  {options.powerOnSoundIndex === idx && (
                    <Tooltip label={i18n`Power-on sound`}>
                      <span style={{ display: "inline-flex" }}>
                        <CirclePower height="12pt" width="12pt" color="green" />
                      </span>
                    </Tooltip>
                  )}
                  <AlbumArt height={36} width={36} track={track} />
                </Group>
                {renderAction(track, idx)}
              </Group>

              <Stack gap={4}>
                <Group gap="xs" wrap="nowrap" align="baseline">
                  <Text size="xs" c="dimmed" w={64} style={{ flexShrink: 0 }}>
                    {i18n`Title`}
                  </Text>
                  <Text size="sm" fw={500} style={{ minWidth: 0, flex: 1 }}>
                    {renderTitle(track)}
                  </Text>
                </Group>
                <Group gap="xs" wrap="nowrap" align="baseline">
                  <Text size="xs" c="dimmed" w={64} style={{ flexShrink: 0 }}>
                    {i18n`Artist`}
                  </Text>
                  <Text size="sm" style={{ minWidth: 0, flex: 1 }}>
                    {renderArtist(track)}
                  </Text>
                </Group>
                <Group gap="xs" wrap="nowrap" align="baseline">
                  <Text size="xs" c="dimmed" w={64} style={{ flexShrink: 0 }}>
                    {i18n`Album`}
                  </Text>
                  <Text size="sm" style={{ minWidth: 0, flex: 1 }}>
                    {renderAlbum(track)}
                  </Text>
                </Group>
              </Stack>

              <Group justify="space-between" gap="xs" wrap="nowrap">
                <Text
                  size="xs"
                  c="dimmed"
                  lineClamp={1}
                  style={{ minWidth: 0, flex: 1 }}
                >
                  {track.fileName || "—"}
                </Text>
                <Text
                  size="xs"
                  c="dimmed"
                  style={{
                    fontVariantNumeric: "tabular-nums",
                    flexShrink: 0,
                  }}
                >
                  {formatDuration(track.duration ?? durations[track.uuid])}
                </Text>
              </Group>
            </Stack>
          </Paper>
        ))}
      </Stack>
    );
  }

  return (
    <Table.ScrollContainer minWidth={720}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th ta="left">{label}</Table.Th>
            <Table.Th ta="right">#</Table.Th>
            <Table.Th ta="left">{i18n`Cover`}</Table.Th>
            <Table.Th ta="left">{i18n`Album`}</Table.Th>
            <Table.Th ta="left">{i18n`Artist`}</Table.Th>
            <Table.Th ta="left">{i18n`Title`}</Table.Th>
            <Table.Th ta="left">{i18n`Filename`}</Table.Th>
            <Table.Th ta="left">{i18n`Duration`}</Table.Th>
            <Table.Th ta="right">{i18n`Actions`}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tracks.map((track, idx) => (
            <Table.Tr
              key={
                track.uuid || `${track.artist}-${track.album}-${track.title}`
              }
            >
              <Table.Td ta="left">{renderCheckbox(idx)}</Table.Td>
              <Table.Td ta="right">
                <Group gap={4} justify="flex-end" wrap="nowrap">
                  {options.powerOnSoundIndex === idx && (
                    <Tooltip label={i18n`Power-on sound`}>
                      <span style={{ display: "inline-flex" }}>
                        <CirclePower height="12pt" width="12pt" color="green" />
                      </span>
                    </Tooltip>
                  )}
                  <span>{idx}</span>
                </Group>
              </Table.Td>
              <Table.Td ta="left">
                <AlbumArt height={64} track={track} />
              </Table.Td>
              <Table.Td ta="left">{renderAlbum(track)}</Table.Td>
              <Table.Td ta="left">{renderArtist(track)}</Table.Td>
              <Table.Td ta="left">{renderTitle(track)}</Table.Td>
              <Table.Td ta="left">
                <Text size="sm" c="dimmed">
                  {track.fileName || "—"}
                </Text>
              </Table.Td>
              <Table.Td ta="left">
                <Text
                  size="sm"
                  c="dimmed"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatDuration(track.duration ?? durations[track.uuid])}
                </Text>
              </Table.Td>
              <Table.Td ta="right">{renderAction(track, idx)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
