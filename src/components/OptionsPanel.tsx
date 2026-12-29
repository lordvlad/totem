import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Group,
  NumberInput,
  Text,
  TextInput,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import debounce from "lodash.debounce";
import { useCallback, useEffect } from "react";
import { FormField } from "../components/FormField";
import { useI18n } from "../hooks/useI18n/useI18n";
import { useOptions } from "../hooks/useOptions";
import { useTiptoiPen } from "../hooks/useTiptoiPen";
import {
  findProductIdCollision,
  suggestFreeProductId,
} from "../util/tiptoiPen";
import { ProjectsPanel } from "./ProjectsPanel";

export function OptionsPanel() {
  const i18n = useI18n();
  const [options, setOptions] = useOptions();
  const pen = useTiptoiPen();
  const productIdCollision =
    pen.status === "connected"
      ? findProductIdCollision(pen.gmeFiles, options.productId)
      : undefined;
  const form = useForm({
    initialValues: { ...options },
    onValuesChange: useCallback(
      debounce((values) => setOptions(values), 300),
      [],
    ),
  });

  useEffect(() => {
    form.setValues(options);
  }, [options]);

  return (
    <>
      <FormField label={i18n`Project Name`}>
        <TextInput mt={0.75} {...form.getInputProps("projectName")} />
      </FormField>

      <FormField
        label={i18n`Product ID`}
        tooltip={i18n`ID of the product. Used to generate the OID codes.`}
      >
        <NumberInput
          min={1}
          max={1000}
          mt={0.75}
          {...form.getInputProps("productId")}
        />
        {productIdCollision && (
          <Alert color="orange" mt="xs" p="xs">
            <Group justify="space-between" gap="xs">
              <Text size="xs">
                {i18n`Product ID ${options.productId} is already used on the pen by ${productIdCollision.fileName}.`}
              </Text>
              <Button
                size="compact-xs"
                variant="light"
                color="orange"
                onClick={() => {
                  const freeId = suggestFreeProductId(pen.gmeFiles);
                  if (freeId !== null) setOptions({ productId: freeId });
                }}
              >
                {i18n`Auto-pick free ID`}
              </Button>
            </Group>
          </Alert>
        )}
      </FormField>

      <FormField
        label={i18n`OID Code Resolution`}
        tooltip={i18n`Resolution at which OID codes will be generated.`}
      >
        <NumberInput
          mt={0.75}
          {...form.getInputProps("oidCodeResolution")}
          rightSection="DPI"
        />
      </FormField>

      <FormField
        label={i18n`OID Pixel Size`}
        tooltip={
          <>
            {i18n`Number of pixels (squared) for each dot in the OID code.`}
            <br />
            <br />
            {i18n`Use the test page to find the optimal value for your printer.`}
          </>
        }
      >
        <NumberInput
          mt={0.75}
          {...form.getInputProps("oidCodePixelSize")}
          rightSection="px"
        />
      </FormField>

      <FormField
        label={i18n`"Play All" Code`}
        tooltip={i18n`OID code that will trigger the playback of all tracks.`}
      >
        <NumberInput
          min={1}
          max={0xffff}
          mt={0.75}
          {...form.getInputProps("playAllOid")}
        />
      </FormField>

      <FormField
        label={i18n`Replay Code`}
        tooltip={i18n`OID code that will trigger the replay of the last track.`}
      >
        <NumberInput
          min={1}
          max={0xffff}
          mt={0.75}
          {...form.getInputProps("replayOid")}
        />
      </FormField>

      <FormField
        label={i18n`Stop Code`}
        tooltip={i18n`OID code that will stop the current track.`}
      >
        <NumberInput
          min={1}
          max={0xffff}
          mt={0.75}
          {...form.getInputProps("stopOid")}
        />
      </FormField>

      <FormField label={i18n`Debug Mode`} tooltip={i18n`Enable debug mode.`}>
        <Checkbox mt={0.75} {...form.getInputProps("debug")} />
      </FormField>

      <Divider my="xl" label={i18n`Projects`} labelPosition="left" />
      <ProjectsPanel />
    </>
  );
}
