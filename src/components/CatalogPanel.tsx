import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Progress,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useCallback, useMemo, useState } from "react";
import { useI18n } from "../hooks/useI18n";
import {
  setActiveTab,
  setCatalogCategory,
  setCatalogQuery,
  useNavigation,
} from "../hooks/useNavigation";
import { useTiptoiPen } from "../hooks/useTiptoiPen";
import {
  type CatalogItem,
  fetchCatalogGmeStream,
  getCatalogCategories,
  getCatalogItems,
  searchCatalog,
} from "../util/catalog";
import { iconStyle } from "../util/constants";
import AlertTriangle from "./icons/AlertTriangle";
import { Download } from "./icons/Download";
import Feather from "./icons/Feather";
import Usb from "./icons/Usb";

const PAGE_SIZE = 36;

export function CatalogPanel() {
  const i18n = useI18n();
  const nav = useNavigation();
  const pen = useTiptoiPen();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{
    loaded: number;
    total: number;
  } | null>(null);

  const allItems = useMemo(() => getCatalogItems(), []);
  const categories = useMemo(() => getCatalogCategories(allItems), [allItems]);

  const filteredItems = useMemo(
    () => searchCatalog(allItems, nav.catalogQuery, nav.catalogCategory),
    [allItems, nav.catalogQuery, nav.catalogCategory],
  );

  const installedFileNames = useMemo(() => {
    const set = new Set<string>();
    for (const f of pen.gmeFiles) {
      set.add(f.fileName.toLowerCase());
    }
    return set;
  }, [pen.gmeFiles]);

  const onAddToPen = useCallback(
    async (item: CatalogItem) => {
      if (pen.status !== "connected") return;
      setDownloadingId(item.id);
      setProgress({ loaded: 0, total: 0 });
      try {
        const stream = await fetchCatalogGmeStream(
          item.gmeUrl,
          (loaded, total) => setProgress({ loaded, total }),
        );
        await pen.pushGme(item.gmeFileName, stream);
        notifications.show({
          title: i18n`Success`,
          message: i18n`Copied to tiptoi pen. Safely eject before unplugging.`,
          autoClose: 10 * 1000,
          icon: <Feather />,
        });
      } catch (e) {
        notifications.show({
          title: i18n`Error`,
          message: String(e),
          autoClose: 10 * 1000,
          icon: <AlertTriangle />,
        });
      } finally {
        setDownloadingId(null);
        setProgress(null);
      }
    },
    [pen, i18n],
  );

  const displayItems = filteredItems.slice(0, visibleCount);
  const hasMore = filteredItems.length > visibleCount;

  return (
    <Stack gap="md">
      {pen.isSupported && pen.status !== "connected" && (
        <Alert
          color="blue"
          variant="light"
          icon={<Usb {...iconStyle} />}
          p="xs"
          data-testid="pen-connect-hint"
        >
          <Group justify="space-between" gap="xs">
            <Text size="xs">
              {i18n`Connect your tiptoi pen in the Pen tab for quicker access.`}
            </Text>
            <Button
              size="compact-xs"
              variant="light"
              onClick={() => setActiveTab("pen")}
            >
              {i18n`Open Pen tab`}
            </Button>
          </Group>
        </Alert>
      )}

      <Group align="flex-end" gap="sm">
        <TextInput
          style={{ flex: 1, minWidth: 220 }}
          placeholder={i18n`Search tiptoi catalog by title or article number...`}
          value={nav.catalogQuery}
          onChange={(e) => {
            setCatalogQuery(e.currentTarget.value);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label={i18n`Search catalog`}
        />
        <Select
          w={220}
          clearable
          placeholder={i18n`All categories`}
          data={categories}
          value={nav.catalogCategory}
          onChange={(value) => {
            setCatalogCategory(value);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label={i18n`Category`}
        />
        <Badge variant="light" size="lg">
          {filteredItems.length}
        </Badge>
      </Group>

      {displayItems.length === 0 ? (
        <Text c="dimmed" ta="center" py="xl">
          {i18n`No matching books found in catalog.`}
        </Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
          {displayItems.map((item) => {
            const isInstalled = installedFileNames.has(
              item.gmeFileName.toLowerCase(),
            );
            const isDownloading = downloadingId === item.id;
            const isHighlighted = nav.highlightedCatalogId === item.id;
            const pct =
              isDownloading && progress && progress.total > 0
                ? Math.min(
                    100,
                    Math.round((progress.loaded / progress.total) * 100),
                  )
                : 0;

            return (
              <Card
                key={item.id}
                withBorder
                padding="sm"
                radius="md"
                style={
                  isHighlighted
                    ? {
                        borderColor: "var(--mantine-color-orange-5)",
                        borderWidth: 2,
                      }
                    : undefined
                }
                data-testid={`catalog-card-${item.id}`}
              >
                {item.imageUrl && (
                  <Card.Section
                    p="xs"
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      background: "var(--mantine-color-default-hover)",
                    }}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      style={{
                        height: 140,
                        maxWidth: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </Card.Section>
                )}

                <Stack gap="xs" mt="sm" style={{ flex: 1 }}>
                  <Group gap={6} wrap="wrap">
                    <Badge size="xs" variant="light">
                      {item.category}
                    </Badge>
                    {item.articleNumbers.map((num) => (
                      <Badge key={num} size="xs" variant="outline" color="gray">
                        {num}
                      </Badge>
                    ))}
                    {isInstalled && (
                      <Badge size="xs" color="green" variant="light">
                        {i18n`On pen`}
                      </Badge>
                    )}
                  </Group>

                  <Text fw={600} size="sm" lineClamp={2}>
                    {item.title}
                  </Text>

                  <Text size="xs" c="dimmed" truncate="end">
                    {item.gmeFileName}
                  </Text>

                  {isDownloading && (
                    <Progress
                      value={pct || 100}
                      animated={progress?.total === 0}
                      size="sm"
                    />
                  )}

                  <Group
                    justify="space-between"
                    align="center"
                    mt="auto"
                    pt="xs"
                    gap="xs"
                  >
                    {pen.status === "connected" ? (
                      <Button
                        size="xs"
                        variant={isInstalled ? "light" : "filled"}
                        color={isInstalled ? "green" : undefined}
                        loading={isDownloading}
                        disabled={downloadingId !== null && !isDownloading}
                        onClick={() => void onAddToPen(item)}
                        leftSection={<Usb {...iconStyle} />}
                      >
                        {isInstalled
                          ? i18n`Reinstall on pen`
                          : i18n`Add to tiptoi`}
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="light"
                        component="a"
                        href={item.gmeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        leftSection={<Download {...iconStyle} />}
                      >
                        {i18n`Download GME`}
                      </Button>
                    )}

                    <Anchor
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="xs"
                    >
                      {i18n`Details`}
                    </Anchor>
                  </Group>
                </Stack>
              </Card>
            );
          })}
        </SimpleGrid>
      )}

      {hasMore && (
        <Group justify="center">
          <Button
            variant="light"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            {i18n`Load more`} ({filteredItems.length - visibleCount})
          </Button>
        </Group>
      )}
    </Stack>
  );
}
