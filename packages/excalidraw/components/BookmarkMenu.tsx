import clsx from "clsx";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  EDITOR_LS_KEYS,
  randomId,
  KEYS,
  addEventListener,
  EVENT,
  easeToValuesRAF,
  easeOut,
} from "@excalidraw/common";

import { atom, useAtom } from "../editor-jotai";

import { useApp, useExcalidrawSetAppState } from "./App";
import { Button } from "./Button";
import { ButtonIcon } from "./ButtonIcon";
import ConfirmDialog from "./ConfirmDialog";
import { TextField } from "./TextField";
import { BookmarkIcon, TrashIcon, CloseIcon, checkIcon, pencilIcon } from "./icons";

import "./BookmarkMenu.scss";

import type { Zoom } from "../types";

export interface ViewportBookmark {
  id: string;
  name: string;
  scrollX: number;
  scrollY: number;
  zoom: number;
  createdAt: number;
}

const BOOKMARKS_THRESHOLD = {
  scroll: 200,
  zoom: 0.1,
};

const DEFAULT_BOOKMARK_NAME = "未命名书签";

const loadBookmarksFromStorage = (): ViewportBookmark[] => {
  try {
    const data = localStorage.getItem(EDITOR_LS_KEYS.VIEWPORT_BOOKMARKS);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Failed to load bookmarks from localStorage:", error);
  }
  return [];
};

const saveBookmarksToStorage = (bookmarks: ViewportBookmark[]) => {
  try {
    localStorage.setItem(
      EDITOR_LS_KEYS.VIEWPORT_BOOKMARKS,
      JSON.stringify(bookmarks),
    );
  } catch (error) {
    console.error("Failed to save bookmarks to localStorage:", error);
  }
};

export const bookmarksAtom = atom<ViewportBookmark[]>(loadBookmarksFromStorage());

export const activeBookmarkIdAtom = atom<string | null>(null);

export const editingBookmarkIdAtom = atom<string | null>(null);

const BookmarkMenuWrapper = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  return <div className="layer-ui__bookmarks">{children}</div>;
};

interface BookmarkItemProps {
  bookmark: ViewportBookmark;
  isActive: boolean;
  isEditing: boolean;
  onEdit: (id: string) => void;
  onSaveEdit: (id: string, name: string) => void;
  onCancelEdit: () => void;
  onDelete: (bookmark: ViewportBookmark) => void;
  onGoTo: (bookmark: ViewportBookmark) => void;
}

const BookmarkItem = ({
  bookmark,
  isActive,
  isEditing,
  onEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  onGoTo,
}: BookmarkItemProps) => {
  const [editName, setEditName] = useState(bookmark.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === KEYS.ENTER) {
      e.preventDefault();
      e.stopPropagation();
      onSaveEdit(bookmark.id, editName || DEFAULT_BOOKMARK_NAME);
    } else if (e.key === KEYS.ESCAPE) {
      e.preventDefault();
      e.stopPropagation();
      onCancelEdit();
    }
  };

  const formattedTime = useMemo(() => {
    const date = new Date(bookmark.createdAt);
    return date.toLocaleString("zh-CN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [bookmark.createdAt]);

  if (isEditing) {
    return (
      <div className="bookmark-item bookmark-item--editing">
        <div className="bookmark-icon">
          {BookmarkIcon}
        </div>
        <TextField
          ref={inputRef}
          value={editName}
          onChange={setEditName}
          placeholder="书签名称"
          onKeyDown={handleKeyDown}
          className="bookmark-item__input"
        />
        <div className="bookmark-item__actions">
          <ButtonIcon
            standalone
            icon={checkIcon}
            title="保存"
            onClick={() => onSaveEdit(bookmark.id, editName || DEFAULT_BOOKMARK_NAME)}
          />
          <ButtonIcon
            standalone
            icon={CloseIcon}
            title="取消"
            onClick={onCancelEdit}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx("bookmark-item", {
        "bookmark-item--active": isActive,
      })}
      onClick={() => onGoTo(bookmark)}
    >
      <div className="bookmark-icon">
        {BookmarkIcon}
      </div>
      <div className="bookmark-item__info">
        <div className="bookmark-item__name">{bookmark.name}</div>
        <div className="bookmark-item__meta">
          <span className="bookmark-item__time">{formattedTime}</span>
          <span className="bookmark-item__zoom">
            {Math.round(bookmark.zoom * 100)}%
          </span>
        </div>
      </div>
      <div className="bookmark-item__actions">
        <ButtonIcon
          standalone
          icon={pencilIcon}
          title="重命名"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(bookmark.id);
          }}
        />
        <ButtonIcon
          standalone
          icon={TrashIcon}
          title="删除"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(bookmark);
          }}
        />
      </div>
    </div>
  );
};

export const BookmarkMenu = () => {
  const app = useApp();
  const setAppState = useExcalidrawSetAppState();

  const [bookmarks, setBookmarks] = useAtom(bookmarksAtom);
  const [activeBookmarkId, setActiveBookmarkId] = useAtom(activeBookmarkIdAtom);
  const [editingBookmarkId, setEditingBookmarkId] = useAtom(editingBookmarkIdAtom);

  const [deleteConfirm, setDeleteConfirm] = useState<ViewportBookmark | null>(
    null,
  );

  const checkIsBookmarkActive = useCallback(
    (
      bookmark: ViewportBookmark,
      currentScrollX: number,
      currentScrollY: number,
      currentZoom: Zoom["value"],
    ): boolean => {
      const scrollDiffX = Math.abs(bookmark.scrollX - currentScrollX);
      const scrollDiffY = Math.abs(bookmark.scrollY - currentScrollY);
      const zoomDiff = Math.abs(bookmark.zoom - currentZoom);

      return (
        scrollDiffX < BOOKMARKS_THRESHOLD.scroll &&
        scrollDiffY < BOOKMARKS_THRESHOLD.scroll &&
        zoomDiff < BOOKMARKS_THRESHOLD.zoom
      );
    },
    [],
  );

  useEffect(() => {
    const handleScrollChange = (
      scrollX: number,
      scrollY: number,
      zoom: Zoom,
    ) => {
      let foundActive: string | null = null;
      for (const bookmark of bookmarks) {
        if (checkIsBookmarkActive(bookmark, scrollX, scrollY, zoom.value)) {
          foundActive = bookmark.id;
          break;
        }
      }
      setActiveBookmarkId(foundActive);
    };

    const unsubscribe = app.api.onScrollChange(handleScrollChange);

    handleScrollChange(
      app.state.scrollX,
      app.state.scrollY,
      app.state.zoom,
    );

    return unsubscribe;
  }, [app, bookmarks, checkIsBookmarkActive, setActiveBookmarkId]);

  useEffect(() => {
    saveBookmarksToStorage(bookmarks);
  }, [bookmarks]);

  const addBookmark = useCallback(() => {
    const newBookmark: ViewportBookmark = {
      id: randomId(),
      name: DEFAULT_BOOKMARK_NAME,
      scrollX: app.state.scrollX,
      scrollY: app.state.scrollY,
      zoom: app.state.zoom.value,
      createdAt: Date.now(),
    };

    setBookmarks((prev: ViewportBookmark[]) => [newBookmark, ...prev]);
    setEditingBookmarkId(newBookmark.id);
  }, [app.state, setBookmarks, setEditingBookmarkId]);

  const goToBookmark = useCallback(
    (bookmark: ViewportBookmark) => {
      const origScrollX = app.state.scrollX;
      const origScrollY = app.state.scrollY;
      const origZoom = app.state.zoom.value;

      easeToValuesRAF({
        fromValues: {
          scrollX: origScrollX,
          scrollY: origScrollY,
          zoom: origZoom,
        },
        toValues: {
          scrollX: bookmark.scrollX,
          scrollY: bookmark.scrollY,
          zoom: bookmark.zoom,
        },
        interpolateValue: (from, to, progress, key) => {
          if (key === "zoom") {
            return from * Math.pow(to / from, easeOut(progress));
          }
          return undefined;
        },
        onStep: ({ scrollX, scrollY, zoom }) => {
          setAppState({
            scrollX,
            scrollY,
            zoom: { value: zoom as any },
          });
        },
        onStart: () => {
          setAppState({ shouldCacheIgnoreZoom: true });
        },
        onEnd: () => {
          setAppState({ shouldCacheIgnoreZoom: false });
        },
        onCancel: () => {
          setAppState({ shouldCacheIgnoreZoom: false });
        },
        duration: 300,
      });
    },
    [app, setAppState],
  );

  const deleteBookmark = useCallback(
    (bookmark: ViewportBookmark) => {
      setDeleteConfirm(bookmark);
    },
    [],
  );

  const confirmDelete = useCallback(() => {
    if (deleteConfirm) {
      setBookmarks((prev: ViewportBookmark[]) => prev.filter((b: ViewportBookmark) => b.id !== deleteConfirm.id));
      if (activeBookmarkId === deleteConfirm.id) {
        setActiveBookmarkId(null);
      }
      if (editingBookmarkId === deleteConfirm.id) {
        setEditingBookmarkId(null);
      }
      setDeleteConfirm(null);
    }
  }, [
    deleteConfirm,
    setBookmarks,
    activeBookmarkId,
    editingBookmarkId,
    setActiveBookmarkId,
    setEditingBookmarkId,
  ]);

  const editBookmark = useCallback(
    (id: string) => {
      setEditingBookmarkId(id);
    },
    [setEditingBookmarkId],
  );

  const saveEditBookmark = useCallback(
    (id: string, name: string) => {
      setBookmarks((prev: ViewportBookmark[]) =>
        prev.map((b: ViewportBookmark) => (b.id === id ? { ...b, name } : b)),
      );
      setEditingBookmarkId(null);
    },
    [setBookmarks, setEditingBookmarkId],
  );

  const cancelEditBookmark = useCallback(() => {
    setEditingBookmarkId(null);
  }, [setEditingBookmarkId]);

  useEffect(() => {
    return addEventListener(
      document,
      EVENT.KEYDOWN,
      (event) => {
        if (event.key === KEYS.ESCAPE) {
          if (editingBookmarkId) {
            event.stopPropagation();
            cancelEditBookmark();
          }
        }
      },
      { capture: true },
    );
  }, [editingBookmarkId, cancelEditBookmark]);

  return (
    <BookmarkMenuWrapper>
      <div className="layer-ui__bookmarks-header">
        <Button onSelect={addBookmark} className="bookmark-add-button">
          {BookmarkIcon}
          <span>添加当前视角</span>
        </Button>
      </div>

      <div className="layer-ui__bookmarks-list">
        {bookmarks.length === 0 ? (
          <div className="bookmarks-empty">
            <div className="bookmarks-empty__icon">{BookmarkIcon}</div>
            <p>暂无书签</p>
            <p className="bookmarks-empty__hint">点击上方按钮保存当前视角</p>
          </div>
        ) : (
          bookmarks.map((bookmark) => (
            <BookmarkItem
              key={bookmark.id}
              bookmark={bookmark}
              isActive={activeBookmarkId === bookmark.id}
              isEditing={editingBookmarkId === bookmark.id}
              onEdit={editBookmark}
              onSaveEdit={saveEditBookmark}
              onCancelEdit={cancelEditBookmark}
              onDelete={deleteBookmark}
              onGoTo={goToBookmark}
            />
          ))
        )}
      </div>

      {deleteConfirm && (
        <ConfirmDialog
          title="删除书签"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm(null)}
        >
          <p>{`确定要删除书签「${deleteConfirm.name}」吗？`}</p>
        </ConfirmDialog>
      )}
    </BookmarkMenuWrapper>
  );
};
