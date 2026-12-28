import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { useCallback } from "react";
import { useI18n } from "../hooks/useI18n";
import { openCatalogItem } from "../hooks/useNavigation";
import { useOptions } from "../hooks/useOptions";
import { useTiptoiPen } from "../hooks/useTiptoiPen";
import { findCatalogItemForPenFile } from "../util/catalog";
import { iconStyle } from "../util/constants";
import {
  findProductIdCollision,
  suggestFreeProductId,
} from "../util/tiptoiPen";
import AlertTriangle from "./icons/AlertTriangle";
import { RefreshCCW } from "./icons/RefreshCCW";
import Trash from "./icons/Trash";
import Usb from "./icons/Usb";

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PenStatusCard() {
  const i18n = useI18n();
  const [options, setOptions] = useOptions();
  const pen = useTiptoiPen();
  const [filesOpen, { toggle: toggleFiles }] = useDisclosure(false);

  const onConnect = useCallback(async () => {
    try {
      await pen.connect();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      notifications.show({
        title: i18n`Error`,
        message: String(e),
        autoClose: 10 * 1000,
        icon: <AlertTriangle />,
      });
    }
  }, [pen, i18n]);

  const onReconnect = useCallback(async () => {
    try {
      await pen.reconnect();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      notifications.show({
        title: i18n`Error`,
        message: String(e),
        autoClose: 10 * 1000,
        icon: <AlertTriangle />,
      });
    }
  }, [pen, i18n]);

  const onDelete = useCallback(
    async (fileName: string) => {
      try {
        await pen.removeGme(fileName);
        notifications.show({
          title: i18n`Success`,
          message: i18n`Deleted from tiptoi pen`,
          autoClose: 5 * 1000,
        });
      } catch (e) {
        notifications.show({
          title: i18n`Error`,
          message: String(e),
          autoClose: 10 * 1000,
          icon: <AlertTriangle />,
        });
      }
    },
    [pen, i18n],
  );

  if (!pen.isSupported) return null;

  const collision =
    pen.status === "connected"
      ? findProductIdCollision(pen.gmeFiles, options.productId)
      : undefined;

  const onAutoPickFreeId = () => {
    const freeId = suggestFreeProductId(pen.gmeFiles);
    if (freeId !== null) {
      setOptions({ productId: freeId });
    }
  };

  return (
    <Paper withBorder p="xs" mb="sm" data-testid="pen-status-card">
      {pen.status === "disconnected" && (
        <Group justify="space-between" gap="xs">
          <Text size="sm" c="dimmed">
            {i18n`Connect your tiptoi pen to push GME files directly.`}
          </Text>
          <Button
            size="xs"
            variant="light"
            loading={pen.isBusy}
            onClick={onConnect}
            leftSection={<Usb {...iconStyle} />}
          >
            {i18n`Connect tiptoi pen`}
          </Button>
        </Group>
      )}

      {pen.status === "needs-permission" && (
        <Group justify="space-between" gap="xs">
          <Group gap="xs">
            <Badge color="yellow" variant="light">
              {i18n`Reconnect required`}
            </Badge>
            <Text size="sm">{pen.directoryName}</Text>
          </Group>
          <Group gap="xs">
            <Button
              size="xs"
              variant="light"
              loading={pen.isBusy}
              onClick={onReconnect}
              leftSection={<Usb {...iconStyle} />}
            >
              {i18n`Reconnect tiptoi pen`}
            </Button>
            <Button
              size="xs"
              variant="subtle"
              color="gray"
              onClick={() => void pen.disconnect()}
            >
              {i18n`Disconnect`}
            </Button>
          </Group>
        </Group>
      )}

      {pen.status === "connected" && (
        <Stack gap="xs">
          <Group justify="space-between" gap="xs">
            <Group gap="xs">
              <Badge color="green" variant="light">
                {i18n`Connected`}
              </Badge>
              <Text size="sm" fw={500}>
                {pen.directoryName}
              </Text>
              {pen.penInfo && (
                <Text size="xs" c="dimmed">
                  {[pen.penInfo.language, pen.penInfo.firmware]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              )}
              <Badge size="sm" variant="outline">
                {pen.gmeFiles.length} GME
              </Badge>
            </Group>
            <Group gap={4}>
              <Button
                size="xs"
                variant="subtle"
                onClick={toggleFiles}
                disabled={pen.gmeFiles.length === 0}
              >
                {filesOpen ? i18n`Hide files` : i18n`Manage files`}
              </Button>
              <ActionIcon
                size="sm"
                variant="subtle"
                aria-label={i18n`Refresh`}
                loading={pen.isBusy}
                onClick={() => void pen.refresh()}
              >
                <RefreshCCW {...iconStyle} />
              </ActionIcon>
              <Button
                size="xs"
                variant="subtle"
                color="gray"
                onClick={() => void pen.disconnect()}
              >
                {i18n`Disconnect`}
              </Button>
            </Group>
          </Group>

          {collision && (
            <Alert
              color="orange"
              icon={<AlertTriangle {...iconStyle} />}
              p="xs"
              data-testid="pen-product-id-collision"
            >
              <Group justify="space-between" gap="xs">
                <Text size="xs">
                  {i18n`Product ID ${options.productId} is already used on the pen by ${collision.fileName}.`}
                </Text>
                <Button
                  size="compact-xs"
                  variant="light"
                  color="orange"
                  onClick={onAutoPickFreeId}
                >
                  {i18n`Auto-pick free ID`}
                </Button>
              </Group>
            </Alert>
          )}

          {filesOpen && pen.gmeFiles.length > 0 && (
            <Table fz="xs" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{i18n`File`}</Table.Th>
                  <Table.Th>{i18n`Product ID`}</Table.Th>
                  <Table.Th>{i18n`Size`}</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {pen.gmeFiles.map((file) => {
                  const catalogMatch = findCatalogItemForPenFile(file.fileName);
                  return (
                    <Table.Tr key={file.fileName}>
                      <Table.Td>
                        {catalogMatch ? (
                          <Stack gap={0}>
                            <Anchor
                              component="button"
                              type="button"
                              size="xs"
                              fw={500}
                              ta="left"
                              onClick={() => openCatalogItem(catalogMatch)}
                            >
                              {catalogMatch.title}
                            </Anchor>
                            <Text size="xs" c="dimmed">
                              {file.fileName}
                            </Text>
                          </Stack>
                        ) : (
                          file.fileName
                        )}
                      </Table.Td>
                      <Table.Td>{file.productId ?? "—"}</Table.Td>
                      <Table.Td>{formatSize(file.size)}</Table.Td>
                      <Table.Td>
                        <ActionIcon
                          size="xs"
                          color="red"
                          variant="subtle"
                          aria-label={`${i18n`Delete`} ${file.fileName}`}
                          onClick={() => void onDelete(file.fileName)}
                        >
                          <Trash {...iconStyle} />
                        </ActionIcon>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          )}
        </Stack>
      )}
    </Paper>
  );
}
