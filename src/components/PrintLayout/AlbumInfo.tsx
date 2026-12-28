import { Box, Text, Title } from "@mantine/core";
import { useLibrary } from "../../hooks/useLibrary";
import { useOptions } from "../../hooks/useOptions";

export function AlbumInfo() {
  const { projectName } = useOptions()[0];
  const { value: tracks } = useLibrary("tracks");

  if (tracks.length === 0) {
    return null;
  }

  const albums = [
    ...new Set(tracks.map((t) => t.album?.trim()).filter(Boolean)),
  ];
  const artists = [
    ...new Set(tracks.map((t) => t.artist?.trim()).filter(Boolean)),
  ];

  const heading = albums.length === 1 ? albums[0] : projectName;
  const subheading = artists.length === 1 ? artists[0] : undefined;

  if (!heading && !subheading) {
    return null;
  }

  return (
    <Box my="xs">
      {heading && <Title order={3}>{heading}</Title>}
      {subheading && (
        <Text size="sm" c="dimmed">
          {subheading}
        </Text>
      )}
    </Box>
  );
}
