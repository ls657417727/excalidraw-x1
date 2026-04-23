import { nanoid } from "nanoid";

import { cloneJSON } from "@excalidraw/common";

import type { ExcalidrawElement } from "@excalidraw/element/types";

import { EditorLocalStorage } from "../data/EditorLocalStorage";

import type { AppState } from "../types";
import type { Page, PageId, PageData, PageHistoryState } from "./types";

const PAGES_LS_KEY = "excalidraw-pages";
const PAGE_DATA_PREFIX = "excalidraw-page-data-";
const PAGE_HISTORY_PREFIX = "excalidraw-page-history-";

export const generatePageId = (): PageId => nanoid() as PageId;

export const DEFAULT_PAGE_NAME = "Page 1";

export class PageStorage {
  static getPages(): Page[] {
    try {
      const data = EditorLocalStorage.get<Page[]>(PAGES_LS_KEY as any);
      if (data && Array.isArray(data)) {
        return data;
      }
    } catch (e) {
      console.error("Failed to load pages from localStorage", e);
    }
    return [];
  }

  static savePages(pages: Page[]): void {
    try {
      EditorLocalStorage.set(PAGES_LS_KEY as any, pages);
    } catch (e) {
      console.error("Failed to save pages to localStorage", e);
    }
  }

  static getPageData(pageId: PageId): PageData | null {
    try {
      const key = `${PAGE_DATA_PREFIX}${pageId}`;
      const data = EditorLocalStorage.get<PageData>(key as any);
      if (data) {
        return data;
      }
    } catch (e) {
      console.error(`Failed to load page data for ${pageId}`, e);
    }
    return null;
  }

  static savePageData(pageData: PageData): void {
    try {
      const key = `${PAGE_DATA_PREFIX}${pageData.pageId}`;
      EditorLocalStorage.set(key as any, cloneJSON(pageData));
    } catch (e) {
      console.error(`Failed to save page data for ${pageData.pageId}`, e);
    }
  }

  static deletePageData(pageId: PageId): void {
    try {
      const dataKey = `${PAGE_DATA_PREFIX}${pageId}`;
      EditorLocalStorage.delete(dataKey as any);
      const historyKey = `${PAGE_HISTORY_PREFIX}${pageId}`;
      EditorLocalStorage.delete(historyKey as any);
    } catch (e) {
      console.error(`Failed to delete page data for ${pageId}`, e);
    }
  }

  static createDefaultPage(): Page {
    return {
      id: generatePageId(),
      name: DEFAULT_PAGE_NAME,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  static createPage(name: string, elements: ExcalidrawElement[], appState: Partial<AppState>): { page: Page; pageData: PageData } {
    const pageId = generatePageId();
    const page: Page = {
      id: pageId,
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const pageData: PageData = {
      pageId,
      elements: cloneJSON(elements),
      appState: cloneJSON(appState),
    };
    return { page, pageData };
  }

  static duplicatePage(sourcePage: Page, sourceElements: ExcalidrawElement[], sourceAppState: Partial<AppState>, newName: string): { page: Page; pageData: PageData } {
    const pageId = generatePageId();
    const page: Page = {
      id: pageId,
      name: newName,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const pageData: PageData = {
      pageId,
      elements: cloneJSON(sourceElements),
      appState: cloneJSON(sourceAppState),
    };
    return { page, pageData };
  }

  static savePageHistory(pageId: PageId, historyState: PageHistoryState): void {
    try {
      const key = `${PAGE_HISTORY_PREFIX}${pageId}`;
      const serializableState = {
        undoStackLength: historyState.undoStack.length,
        redoStackLength: historyState.redoStack.length,
      };
      EditorLocalStorage.set(key as any, serializableState);
    } catch (e) {
      console.error(`Failed to save page history for ${pageId}`, e);
    }
  }

  static getPageHistoryInfo(pageId: PageId): { undoStackLength: number; redoStackLength: number } | null {
    try {
      const key = `${PAGE_HISTORY_PREFIX}${pageId}`;
      const data = EditorLocalStorage.get<{ undoStackLength: number; redoStackLength: number }>(key as any);
      if (data) {
        return data;
      }
    } catch (e) {
      console.error(`Failed to load page history info for ${pageId}`, e);
    }
    return null;
  }
}
