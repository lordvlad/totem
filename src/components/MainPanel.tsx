import { Flex, Space, Tabs } from "@mantine/core";
import BookOpen from "../components/icons/BookOpen";
import { Download } from "../components/icons/Download";
import Layout from "../components/icons/Layout";
import Music2 from "../components/icons/Music2";
import Folders from "../components/icons/Folders";
import { iconStyle } from "../util/constants";
import { useI18n } from "../hooks/useI18n/useI18n";
import {
  type MainTab,
  setActiveTab,
  useNavigation,
} from "../hooks/useNavigation";
import { AudioPanel } from "./AudioPanel";
import { AudioToolbar } from "./AudioToolbar";
import { CatalogPanel } from "./CatalogPanel";
import Usb from "../components/icons/Usb";
import { DownloadPanel } from "./DownloadPanel";
import { LayoutPanel } from "./LayoutPanel";
import Settings from "../components/icons/Settings";
import { OptionsPanel } from "./OptionsPanel";
import { PenPanel } from "./PenPanel";
import { ProjectsPanel } from "./ProjectsPanel";

export function MainPanel() {
  const i18n = useI18n();
  const nav = useNavigation();
  return (
    <Tabs
      value={nav.activeTab}
      onChange={(value) => {
        if (value) setActiveTab(value as MainTab);
      }}
      keepMounted={false}
    >
      <Tabs.List>
        <Tabs.Tab
          value="audio"
          leftSection={<Music2 {...iconStyle} />}
        >{i18n`Audio`}</Tabs.Tab>
        <Tabs.Tab
          value="projects"
          leftSection={<Folders {...iconStyle} />}
        >{i18n`Projects`}</Tabs.Tab>
        <Tabs.Tab
          value="options"
          leftSection={<Settings {...iconStyle} />}
        >{i18n`Settings`}</Tabs.Tab>
        <Tabs.Tab
          value="layout"
          leftSection={<Layout {...iconStyle} />}
        >{i18n`Layout`}</Tabs.Tab>
        <Tabs.Tab
          value="download"
          leftSection={<Download {...iconStyle} />}
        >{i18n`Downloads`}</Tabs.Tab>
        <Flex style={{ flex: 1 }} />
        <Tabs.Tab
          value="pen"
          leftSection={<Usb {...iconStyle} />}
        >{i18n`Pen`}</Tabs.Tab>
        <Tabs.Tab
          value="catalog"
          leftSection={<BookOpen {...iconStyle} />}
        >{i18n`Catalog`}</Tabs.Tab>
      </Tabs.List>
      <Space h="xl" />
      <Tabs.Panel value="audio">
        <AudioToolbar />
        <Space h="sm" />
        <AudioPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="projects">
        <ProjectsPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="options">
        <OptionsPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="layout">
        <LayoutPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="download">
        <DownloadPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="pen">
        <PenPanel />
        <Space h="xl" />
      </Tabs.Panel>
      <Tabs.Panel value="catalog">
        <CatalogPanel />
        <Space h="xl" />
      </Tabs.Panel>
    </Tabs>
  );
}
