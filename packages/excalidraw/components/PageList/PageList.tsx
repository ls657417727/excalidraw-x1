import clsx from "clsx";
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

import { cloneJSON } from "@excalidraw/common";

import type { ExcalidrawElement } from "@excalidraw/element/types";

import {
  PlusIcon,
  DotsHorizontalIcon,
  TrashIcon,
  DuplicateIcon,
} from "../icons";

import type { AppState, AppClassProperties } from "../../types";
import type { History } from "../../history";
import type { Page, PageId, PageContextMenuState } from "../../page/types";
import { PageManager } from "../../page/pageManager";

import "./PageList.scss";

const PageIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
);

const RenameIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);

interface PageListProps {
  app: AppClassProperties;
  pageManager: PageManager;
  getCurrentElements: () => readonly ExcalidrawElement[];
  getCurrentAppState: () => AppState;
  getCurrentHistory: () => History;
  onPageSwitch: (elements: ExcalidrawElement[], appState: Partial<AppState>) => void;
  isMobile?: boolean;
}

export const PageList: React.FC<PageListProps> = ({
  app,
  pageManager,
  getCurrentElements,
  getCurrentAppState,
  getCurrentHistory,
  onPageSwitch,
  isMobile = false,
}) => {
  const [pages, setPages] = useState<Page[]>(pageManager.getPages());
  const [currentPageId, setCurrentPageId] = useState<PageId>(
    pageManager.getCurrentPageId()
  );
  const [contextMenu, setContextMenu] = useState<PageContextMenuState | null>(
    null
  );
  const [renamingPageId, setRenamingPageId] = useState<PageId | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribePages = pageManager.onPagesUpdatedEmitter.on((newPages) => {
      setPages(cloneJSON(newPages));
    });

    const unsubscribePage = pageManager.onPageChangedEmitter.on((newPageId) => {
      setCurrentPageId(newPageId);
    });

    return () => {
      unsubscribePages();
      unsubscribePage();
    };
  }, [pageManager]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(event.target as Node)
      ) {
        setContextMenu(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (renamingPageId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingPageId]);

  const handleAddPage = useCallback(() => {
    const pageCount = pageManager.getPageCount();
    const newName = `Page ${pageCount + 1}`;
    pageManager.addPage(newName);
  }, [pageManager]);

  const handlePageClick = useCallback(
    (pageId: PageId) => {
      if (pageId === currentPageId) {
        return;
      }

      const result = pageManager.switchToPage(
        pageId,
        [...getCurrentElements()],
        {
          viewBackgroundColor: getCurrentAppState().viewBackgroundColor,
        },
        getCurrentHistory()
      );

      if (result) {
        onPageSwitch(result.elements, result.appState);
      }
    },
    [
      currentPageId,
      pageManager,
      getCurrentElements,
      getCurrentAppState,
      getCurrentHistory,
      onPageSwitch,
    ]
  );

  const handleContextMenu = useCallback(
    (event: React.MouseEvent, pageId: PageId) => {
      event.preventDefault();
      event.stopPropagation();
      setContextMenu({
        pageId,
        top: event.clientY,
        left: event.clientX,
      });
    },
    []
  );

  const handleMenuButtonClick = useCallback(
    (event: React.MouseEvent, pageId: PageId) => {
      event.stopPropagation();
      const rect = (event.target as HTMLElement).getBoundingClientRect();
      setContextMenu({
        pageId,
        top: rect.bottom + 4,
        left: rect.left,
      });
    },
    []
  );

  const handleDeletePage = useCallback(() => {
    if (contextMenu) {
      const pageId = contextMenu.pageId;
      if (pageManager.getPageCount() > 1) {
        const isCurrentPage = pageId === currentPageId;
        const deleted = pageManager.deletePage(pageId);
        if (deleted && isCurrentPage) {
          const newCurrentPageId = pageManager.getCurrentPageId();
          const pageData = pageManager.getPageData(newCurrentPageId);
          if (pageData) {
            onPageSwitch(pageData.elements, pageData.appState);
          }
        }
      }
      setContextMenu(null);
    }
  }, [contextMenu, pageManager, currentPageId, onPageSwitch]);

  const handleDuplicatePage = useCallback(() => {
    if (contextMenu) {
      const sourcePage = pageManager.getPage(contextMenu.pageId);
      if (sourcePage) {
        let elements: ExcalidrawElement[] = [];
        let appState: Partial<AppState> = {};

        if (contextMenu.pageId === currentPageId) {
          elements = [...getCurrentElements()];
          appState = {
            viewBackgroundColor: getCurrentAppState().viewBackgroundColor,
          };
        } else {
          const pageData = pageManager.getPageData(contextMenu.pageId);
          if (pageData) {
            elements = pageData.elements;
            appState = pageData.appState;
          }
        }

        pageManager.duplicatePage(contextMenu.pageId, elements, appState);
      }
      setContextMenu(null);
    }
  }, [contextMenu, pageManager, currentPageId, getCurrentElements, getCurrentAppState]);

  const handleStartRename = useCallback(() => {
    if (contextMenu) {
      const page = pageManager.getPage(contextMenu.pageId);
      if (page) {
        setRenamingPageId(contextMenu.pageId);
        setRenameValue(page.name);
      }
      setContextMenu(null);
    }
  }, [contextMenu, pageManager]);

  const handleRenameSubmit = useCallback(
    (event: React.FocusEvent | React.KeyboardEvent) => {
      if (renamingPageId) {
        const newValue = renameValue.trim();
        if (newValue) {
          pageManager.renamePage(renamingPageId, newValue);
        }
      }
      setRenamingPageId(null);
      setRenameValue("");
    },
    [renamingPageId, renameValue, pageManager]
  );

  const handleRenameKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleRenameSubmit(event);
      } else if (event.key === "Escape") {
        setRenamingPageId(null);
        setRenameValue("");
      }
    },
    [handleRenameSubmit]
  );

  const canDelete = useMemo(() => {
    return pageManager.getPageCount() > 1;
  }, [pageManager]);

  return (
    <div className={clsx("page-list-panel", { "is-mobile": isMobile })}>
      <div className="page-list-header">
        <span>Pages</span>
        <div className="page-list-actions">
          <button
            type="button"
            className="page-list-add-btn"
            onClick={handleAddPage}
            title="Add new page"
          >
            {PlusIcon}
          </button>
        </div>
      </div>

      <div className="page-list-content">
        {pages.length === 0 ? (
          <div className="page-list-empty">
            <span>No pages yet</span>
          </div>
        ) : (
          pages.map((page) => (
            <div
              key={page.id}
              className={clsx("page-list-item", {
                active: page.id === currentPageId,
              })}
              onClick={() => !renamingPageId && handlePageClick(page.id)}
              onContextMenu={(e) => handleContextMenu(e, page.id)}
            >
              <div className="page-list-item-icon">
                <PageIcon />
              </div>

              {renamingPageId === page.id ? (
                <input
                  ref={renameInputRef}
                  type="text"
                  className="page-list-rename-input"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={handleRenameSubmit}
                  onKeyDown={handleRenameKeyDown}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span className="page-list-item-name">{page.name}</span>
              )}

              <button
                type="button"
                className={clsx("page-list-item-menu-btn", {
                  open: contextMenu?.pageId === page.id,
                })}
                onClick={(e) => handleMenuButtonClick(e, page.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  handleContextMenu(e, page.id);
                }}
              >
                {DotsHorizontalIcon}
              </button>
            </div>
          ))
        )}
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="page-list-context-menu"
          style={{
            top: contextMenu.top,
            left: contextMenu.left,
          }}
        >
          <div
            className="page-list-context-menu-item"
            onClick={handleStartRename}
          >
            <RenameIcon />
            <span>Rename</span>
          </div>
          <div
            className="page-list-context-menu-item"
            onClick={handleDuplicatePage}
          >
            {DuplicateIcon}
            <span>Duplicate</span>
          </div>
          <div className="page-list-context-menu-separator" />
          <div
            className={clsx("page-list-context-menu-item", {
              danger: true,
              disabled: !canDelete,
            })}
            onClick={canDelete ? handleDeletePage : undefined}
          >
            {TrashIcon}
            <span>Delete</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default PageList;
