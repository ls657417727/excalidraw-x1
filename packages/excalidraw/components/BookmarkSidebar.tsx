import clsx from "clsx";
import React, {
  useRef,
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  BOOKMARKS_SIDEBAR,
  CLASSES,
  composeEventHandlers,
  EVENT,
  isDevEnv,
  KEYS,
  updateObject,
} from "@excalidraw/common";

import type { MarkOptional, Merge } from "@excalidraw/common/utility-types";

import { useUIAppState } from "../context/ui-appState";
import { atom, useSetAtom } from "../editor-jotai";
import { useOutsideClick } from "../hooks/useOutsideClick";
import { useEditorInterface, useExcalidrawSetAppState } from "./App";
import { BookmarkMenu } from "./BookmarkMenu";
import { Island } from "./Island";
import { CloseIcon, PinIcon } from "./icons";

import "./BookmarkSidebar.scss";

import type { SidebarProps, SidebarPropsContextValue } from "./Sidebar/common";

export const isBookmarkSidebarDockedAtom = atom(false);

const SidebarHeader = ({
  children,
}: {
  children?: React.ReactNode;
}) => {
  return (
    <div className="bookmark-sidebar__header">
      <div className="bookmark-sidebar__header__title">
        <span>视角书签</span>
      </div>
      <div className="bookmark-sidebar__header__buttons">
        {children}
      </div>
    </div>
  );
};

const BookmarkSidebarInner = ({
  children,
  onDock,
  docked,
  className,
  ...rest
}: SidebarProps & Omit<React.RefAttributes<HTMLDivElement>, "onSelect">) => {
  if (isDevEnv() && onDock && docked == null) {
    console.warn(
      "Sidebar: `docked` must be set when `onDock` is supplied for the sidebar to be user-dockable. To hide this message, either pass `docked` or remove `onDock`",
    );
  }

  const setAppState = useExcalidrawSetAppState();

  const setIsSidebarDockedAtom = useSetAtom(isBookmarkSidebarDockedAtom);

  useEffect(() => {
    setIsSidebarDockedAtom(!!docked);
    return () => {
      setIsSidebarDockedAtom(false);
    };
  }, [setIsSidebarDockedAtom, docked]);

  const headerPropsRef = useRef<SidebarPropsContextValue>(
    {} as SidebarPropsContextValue,
  );
  headerPropsRef.current.onCloseRequest = () => {
    setAppState({ openSidebar: null });
  };
  headerPropsRef.current.onDock = (isDocked) => onDock?.(isDocked);
  headerPropsRef.current = updateObject(headerPropsRef.current, {
    docked,
    shouldRenderDockButton: !!onDock && docked != null,
  });

  const islandRef = useRef<HTMLDivElement>(null);

  const editorInterface = useEditorInterface();

  const closeSidebar = useCallback(() => {
    const isDialogOpen = !!document.querySelector(".Dialog");
    if (isDialogOpen) {
      return;
    }
    setAppState({ openSidebar: null });
  }, [setAppState]);

  useOutsideClick(
    islandRef,
    useCallback(
      (event) => {
        if ((event.target as Element).closest(".sidebar-trigger")) {
          return;
        }
        if (!docked || !editorInterface.canFitSidebar) {
          closeSidebar();
        }
      },
      [closeSidebar, docked, editorInterface.canFitSidebar],
    ),
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === KEYS.ESCAPE &&
        (!docked || !editorInterface.canFitSidebar)
      ) {
        closeSidebar();
      }
    };
    document.addEventListener(EVENT.KEYDOWN, handleKeyDown);
    return () => {
      document.removeEventListener(EVENT.KEYDOWN, handleKeyDown);
    };
  }, [closeSidebar, docked, editorInterface.canFitSidebar]);

  const handleDockToggle = () => {
    onDock?.(!docked);
  };

  return (
    <Island
      {...rest}
      className={clsx(
        CLASSES.SIDEBAR,
        "bookmark-sidebar",
        { "bookmark-sidebar--docked": docked },
        className,
      )}
      ref={islandRef}
    >
      <SidebarHeader>
        {onDock && docked != null && (
          <button
            type="button"
            className={clsx("bookmark-sidebar__dock", { selected: docked })}
            onClick={handleDockToggle}
            title={docked ? "取消固定" : "固定侧边栏"}
          >
            {docked ? PinIcon : PinIcon}
          </button>
        )}
        <button
          type="button"
          className="bookmark-sidebar__close"
          onClick={closeSidebar}
          title="关闭"
        >
          {CloseIcon}
        </button>
      </SidebarHeader>
      {children}
    </Island>
  );
};
BookmarkSidebarInner.displayName = "BookmarkSidebarInner";

export const BookmarkSidebar = ({
  children,
  className,
  onDock,
  docked,
  onStateChange,
  __fallback,
  ...rest
}: Merge<
  MarkOptional<Omit<SidebarProps, "name">, "children">,
  {
    onDock?: SidebarProps["onDock"] | false;
  }
>) => {
  const appState = useUIAppState();

  const refPrevOpenSidebar = useRef(appState.openSidebar);
  useEffect(() => {
    if (
      ((!appState.openSidebar &&
        refPrevOpenSidebar?.current?.name === BOOKMARKS_SIDEBAR.name) ||
        (appState.openSidebar?.name === BOOKMARKS_SIDEBAR.name &&
          refPrevOpenSidebar?.current?.name !== BOOKMARKS_SIDEBAR.name) ||
        refPrevOpenSidebar.current?.name === BOOKMARKS_SIDEBAR.name) &&
      appState.openSidebar !== refPrevOpenSidebar.current
    ) {
      onStateChange?.(
        appState.openSidebar?.name !== BOOKMARKS_SIDEBAR.name
          ? null
          : appState.openSidebar,
      );
    }
    refPrevOpenSidebar.current = appState.openSidebar;
  }, [appState.openSidebar, onStateChange]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const shouldRender = mounted && appState.openSidebar?.name === BOOKMARKS_SIDEBAR.name;

  if (!shouldRender) {
    return null;
  }

  return (
    <BookmarkSidebarInner
      {...rest}
      name={BOOKMARKS_SIDEBAR.name}
      key={BOOKMARKS_SIDEBAR.name}
      className={clsx("bookmark-sidebar--root", className)}
      docked={docked}
      onDock={
        onDock === false || (!onDock && docked != null)
          ? undefined
          : composeEventHandlers(onDock as SidebarProps["onDock"], (docked) => {
              if (docked != null) {
                // 这里可以添加持久化逻辑
              }
            })
      }
    >
      {children || <BookmarkMenu />}
    </BookmarkSidebarInner>
  );
};
BookmarkSidebar.displayName = "BookmarkSidebar";
