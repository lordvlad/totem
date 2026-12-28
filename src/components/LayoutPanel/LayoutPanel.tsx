import { useForm } from "@mantine/form";
import debounce from "lodash.debounce";
import { useCallback, useEffect } from "react";
import { useOptions } from "../../hooks/useOptions";
import { CustomLayoutPanel } from "./CustomLayoutPanel";
import { TableLayoutPanel } from "./TableLayoutPanel";
import { TileLayoutPanel } from "./TileLayoutPanel";

export function LayoutPanel() {
  const [options, setOptions] = useOptions();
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
    <section>
      {form.values.layout === "tiles" && <TileLayoutPanel form={form} />}
      {form.values.layout === "table" && <TableLayoutPanel form={form} />}
      {form.values.layout === "custom" && <CustomLayoutPanel form={form} />}
    </section>
  );
}
