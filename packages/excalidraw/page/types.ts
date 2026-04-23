import type { ExcalidrawElement } from "@excalidraw/element/types";
import type { AppState } from "../types";
import type { HistoryDelta } from "../history";

export type PageId = string & { __brand: "PageId" };

export interface Page {
  id: PageId;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface PageData {
  pageId: PageId;
  elements: ExcalidrawElement[];
  appState: Partial<AppState>;
}

export interface PageHistoryState {
  undoStack: HistoryDelta[];
  redoStack: HistoryDelta[];
}

export interface PageManagerState {
  pages: Page[];
  currentPageId: PageId;
}

export interface PageContextMenuState {
  pageId: PageId;
  top: number;
  left: number;
}
