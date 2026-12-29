import { Grid, type GridProps, Text, Tooltip } from "@mantine/core";
import { useClickOutside } from "@mantine/hooks";
import { type PropsWithChildren, type ReactNode, useState } from "react";
import HelpCircle from "../components/icons/HelpCircle";
import { iconStyle } from "../util/constants";

export type FormFieldProps = PropsWithChildren<{
  label: string;
  tooltip?: ReactNode;
}>;

export function FormField({
  label,
  children,
  tooltip,
  ...props
}: FormFieldProps & GridProps) {
  const [clicked, setClicked] = useState(false);
  const [hovered, setHovered] = useState(false);
  const triggerRef = useClickOutside(() => {
    setClicked(false);
    setHovered(false);
  });

  return (
    <Grid {...props} align="center" mih="3.5rem">
      <Grid.Col span={3}>
        <Text>
          {label}
          {tooltip && (
            <Tooltip
              position="right"
              label={tooltip}
              opened={clicked || hovered}
              multiline
              maw={260}
            >
              <button
                ref={triggerRef}
                type="button"
                aria-label={`${label} help`}
                onClick={() =>
                  setClicked((o) => {
                    const next = !o;
                    if (!next) setHovered(false);
                    return next;
                  })
                }
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "inherit",
                  cursor: "pointer",
                  padding: "0 0 0 .5em",
                  position: "relative",
                  top: ".1em",
                  verticalAlign: "baseline",
                }}
              >
                <HelpCircle {...iconStyle} />
              </button>
            </Tooltip>
          )}
        </Text>
      </Grid.Col>
      <Grid.Col span={9}>{children}</Grid.Col>
    </Grid>
  );
}
