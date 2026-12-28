import { Flex, Button, Box } from "@mantine/core";
import AlertTriangle from "../icons/AlertTriangle";
import Github from "../icons/Github";
import Heart from "../icons/Heart";
import { useI18n } from "../../hooks/useI18n/useI18n";
import { iconStyle } from "../../util/constants";

const gitHash = typeof __GIT_HASH__ !== "undefined" ? __GIT_HASH__ : undefined;

export function AppFooter() {
  const i18n = useI18n();

  return (
    <Flex>
      <Button
        component="a"
        variant="subtle"
        target="_blank"
        href="http://github.com/lordvlad/totem"
        leftSection={<Github {...iconStyle} />}
      >
        {i18n`Check it out on Github`}
      </Button>
      <Button
        component="a"
        variant="subtle"
        target="_blank"
        href="https://github.com/lordvlad/totem/issues"
        leftSection={<AlertTriangle {...iconStyle} />}
      >
        {i18n`File an issue`}
      </Button>
      <Button
        component="a"
        variant="subtle"
        target="_blank"
        rel="noopener noreferrer"
        href="https://ko-fi.com/waldemarreusch"
        leftSection={<Heart {...iconStyle} />}
      >
        {i18n`Donate`}
      </Button>
      <Box style={{ flexGrow: 1 }} />
      {gitHash && (
        <Button
          component="a"
          variant="subtle"
          target="_blank"
          href={`https://github.com/lordvlad/totem/commit/${gitHash}`}
        >
          v{gitHash}
        </Button>
      )}
    </Flex>
  );
}
