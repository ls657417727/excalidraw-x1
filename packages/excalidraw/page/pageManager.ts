import { Emitter, cloneJSON } from "@excalidraw/common";

import type { ExcalidrawElement } from "@excalidraw/element/types";

import type { AppState } from "../types";
import { History, HistoryChangedEvent } from "../history";

import {
  PageStorage,
  generatePageId,
  DEFAULT_PAGE_NAME,
} from "./pageStorage";
import type {
  Page,
  PageId,
  PageData,
  PageHistoryState,
  PageManagerState,
} from "./types";

export class PageManager {
  public readonly onPageChangedEmitter = new Emitter<[PageId]>();
  public readonly onPagesUpdatedEmitter = new Emitter<[Page[]]>();

  private pages: Page[] = [];
  private currentPageId: PageId = "" as PageId;
  private pageHistoryStates: Map<PageId, PageHistoryState> = new Map();

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    const storedPages = PageStorage.getPages();

    if (storedPages.length === 0) {
      const defaultPage = PageStorage.createDefaultPage();
      this.pages = [defaultPage];
      this.currentPageId = defaultPage.id;
      PageStorage.savePages(this.pages);
    } else {
      this.pages = storedPages;
      this.currentPageId = storedPages[0].id;
    }
  }

  getState(): PageManagerState {
    return {
      pages: cloneJSON(this.pages),
      currentPageId: this.currentPageId,
    };
  }

  getPages(): Page[] {
    return cloneJSON(this.pages);
  }

  getCurrentPageId(): PageId {
    return this.currentPageId;
  }

  getCurrentPage(): Page | undefined {
    return this.pages.find((p) => p.id === this.currentPageId);
  }

  getPage(pageId: PageId): Page | undefined {
    return this.pages.find((p) => p.id === pageId);
  }

  getPageData(pageId: PageId): PageData | null {
    return PageStorage.getPageData(pageId);
  }

  saveCurrentPageData(elements: ExcalidrawElement[], appState: Partial<AppState>): void {
    const pageData: PageData = {
      pageId: this.currentPageId,
      elements: cloneJSON(elements),
      appState: cloneJSON(appState),
    };
    PageStorage.savePageData(pageData);

    const pageIndex = this.pages.findIndex((p) => p.id === this.currentPageId);
    if (pageIndex !== -1) {
      this.pages[pageIndex] = {
        ...this.pages[pageIndex],
        updatedAt: Date.now(),
      };
      PageStorage.savePages(this.pages);
    }
  }

  savePageHistory(pageId: PageId, history: History): void {
    const historyState: PageHistoryState = {
      undoStack: [...history.undoStack],
      redoStack: [...history.redoStack],
    };
    this.pageHistoryStates.set(pageId, historyState);
  }

  restorePageHistory(pageId: PageId, history: History): void {
    const savedState = this.pageHistoryStates.get(pageId);
    if (savedState) {
      history.undoStack.length = 0;
      history.redoStack.length = 0;
      history.undoStack.push(...savedState.undoStack);
      history.redoStack.push(...savedState.redoStack);
    } else {
      history.clear();
    }
    history.onHistoryChangedEmitter.trigger(
      new HistoryChangedEvent(history.isUndoStackEmpty, history.isRedoStackEmpty),
    );
  }

  switchToPage(
    targetPageId: PageId,
    currentElements: ExcalidrawElement[],
    currentAppState: Partial<AppState>,
    currentHistory: History
  ): { elements: ExcalidrawElement[]; appState: Partial<AppState> } | null {
    if (targetPageId === this.currentPageId) {
      return null;
    }

    const targetPage = this.pages.find((p) => p.id === targetPageId);
    if (!targetPage) {
      return null;
    }

    this.saveCurrentPageData(currentElements, currentAppState);
    this.savePageHistory(this.currentPageId, currentHistory);

    this.currentPageId = targetPageId;

    const targetPageData = PageStorage.getPageData(targetPageId);

    if (targetPageData) {
      this.restorePageHistory(targetPageId, currentHistory);
      this.onPageChangedEmitter.trigger(targetPageId);
      return {
        elements: targetPageData.elements,
        appState: targetPageData.appState,
      };
    }

    this.restorePageHistory(targetPageId, currentHistory);
    this.onPageChangedEmitter.trigger(targetPageId);
    return {
      elements: [],
      appState: {},
    };
  }

  addPage(
    name: string,
    elements: ExcalidrawElement[] = [],
    appState: Partial<AppState> = {}
  ): Page {
    const { page, pageData } = PageStorage.createPage(name, elements, appState);
    PageStorage.savePageData(pageData);

    this.pages = [...this.pages, page];
    PageStorage.savePages(this.pages);
    this.onPagesUpdatedEmitter.trigger(cloneJSON(this.pages));

    return page;
  }

  deletePage(pageId: PageId): boolean {
    if (this.pages.length <= 1) {
      return false;
    }

    const pageIndex = this.pages.findIndex((p) => p.id === pageId);
    if (pageIndex === -1) {
      return false;
    }

    const deletedPage = this.pages[pageIndex];
    this.pages = this.pages.filter((p) => p.id !== pageId);

    if (this.currentPageId === pageId) {
      const newIndex = Math.max(0, pageIndex - 1);
      this.currentPageId = this.pages[newIndex].id;
    }

    PageStorage.deletePageData(pageId);
    this.pageHistoryStates.delete(pageId);
    PageStorage.savePages(this.pages);
    this.onPagesUpdatedEmitter.trigger(cloneJSON(this.pages));

    if (this.currentPageId === pageId) {
      this.onPageChangedEmitter.trigger(this.currentPageId);
    }

    return true;
  }

  renamePage(pageId: PageId, newName: string): boolean {
    const pageIndex = this.pages.findIndex((p) => p.id === pageId);
    if (pageIndex === -1) {
      return false;
    }

    this.pages[pageIndex] = {
      ...this.pages[pageIndex],
      name: newName,
      updatedAt: Date.now(),
    };

    PageStorage.savePages(this.pages);
    this.onPagesUpdatedEmitter.trigger(cloneJSON(this.pages));

    return true;
  }

  duplicatePage(
    sourcePageId: PageId,
    sourceElements: ExcalidrawElement[],
    sourceAppState: Partial<AppState>
  ): Page | null {
    const sourcePage = this.pages.find((p) => p.id === sourcePageId);
    if (!sourcePage) {
      return null;
    }

    const newName = this.generateUniqueName(`${sourcePage.name} (Copy)`);
    const { page, pageData } = PageStorage.duplicatePage(
      sourcePage,
      sourceElements,
      sourceAppState,
      newName
    );

    PageStorage.savePageData(pageData);

    const sourceIndex = this.pages.findIndex((p) => p.id === sourcePageId);
    const newPages = [...this.pages];
    newPages.splice(sourceIndex + 1, 0, page);
    this.pages = newPages;

    PageStorage.savePages(this.pages);
    this.onPagesUpdatedEmitter.trigger(cloneJSON(this.pages));

    return page;
  }

  private generateUniqueName(baseName: string): string {
    const existingNames = new Set(this.pages.map((p) => p.name));
    if (!existingNames.has(baseName)) {
      return baseName;
    }

    let counter = 2;
    let newName = `${baseName} ${counter}`;
    while (existingNames.has(newName)) {
      counter++;
      newName = `${baseName} ${counter}`;
    }
    return newName;
  }

  getPageCount(): number {
    return this.pages.length;
  }
}
