import { proxy, useSnapshot } from "valtio";
import type { CatalogItem } from "../util/catalog";

export type MainTab =
  "audio" | "projects" | "options" | "layout" | "download" | "pen" | "catalog";

interface NavigationState {
  activeTab: MainTab;
  catalogQuery: string;
  catalogCategory: string | null;
  highlightedCatalogId: string | null;
}

const navState = proxy<NavigationState>({
  activeTab: "audio",
  catalogQuery: "",
  catalogCategory: null,
  highlightedCatalogId: null,
});

export function setActiveTab(tab: MainTab) {
  navState.activeTab = tab;
}

export function setCatalogQuery(query: string) {
  navState.catalogQuery = query;
  navState.highlightedCatalogId = null;
}

export function setCatalogCategory(category: string | null) {
  navState.catalogCategory = category;
}

export function openCatalogItem(item: CatalogItem) {
  navState.activeTab = "catalog";
  navState.catalogCategory = null;
  navState.catalogQuery = item.title;
  navState.highlightedCatalogId = item.id;
}

export function useNavigation() {
  return useSnapshot(navState);
}
