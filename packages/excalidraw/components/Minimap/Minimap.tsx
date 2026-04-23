import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";

import {
  getCommonBounds,
  getElementBounds,
  getVisibleSceneBounds,
} from "@excalidraw/element";
import { arrayToMap } from "@excalidraw/common";

import {
  useExcalidrawAppState,
  useExcalidrawElements,
  useExcalidrawSetAppState,
} from "../App";

import "./Minimap.scss";

const MINIMAP_WIDTH = 200;
const MINIMAP_HEIGHT = 150;
const MINIMAP_PADDING = 10;
const VIEWPORT_BOX_STROKE_WIDTH = 2;

const Minimap = () => {
  const appState = useExcalidrawAppState();
  const elements = useExcalidrawElements();
  const setAppState = useExcalidrawSetAppState();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    scrollX: number;
    scrollY: number;
  } | null>(null);

  const elementsMap = useMemo(() => arrayToMap(elements), [elements]);

  const sceneInfo = useMemo(() => {
    if (elements.length === 0) {
      return null;
    }

    const [minX, minY, maxX, maxY] = getCommonBounds(elements, elementsMap);
    const sceneWidth = maxX - minX;
    const sceneHeight = maxY - minY;

    if (sceneWidth === 0 || sceneHeight === 0) {
      return null;
    }

    const availableWidth = MINIMAP_WIDTH - MINIMAP_PADDING * 2;
    const availableHeight = MINIMAP_HEIGHT - MINIMAP_PADDING * 2;

    const scaleX = availableWidth / sceneWidth;
    const scaleY = availableHeight / sceneHeight;
    const scale = Math.min(scaleX, scaleY);

    const offsetX = MINIMAP_PADDING + (availableWidth - sceneWidth * scale) / 2;
    const offsetY = MINIMAP_PADDING + (availableHeight - sceneHeight * scale) / 2;

    return {
      minX,
      minY,
      maxX,
      maxY,
      sceneWidth,
      sceneHeight,
      scale,
      offsetX,
      offsetY,
    };
  }, [elements, elementsMap]);

  const renderMinimap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = appState.theme === "dark" ? "#1e1e1e" : "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!sceneInfo || elements.length === 0) {
      return;
    }

    const { minX, minY, scale, offsetX, offsetY } = sceneInfo;

    for (const element of elements) {
      const [elMinX, elMinY, elMaxX, elMaxY] = getElementBounds(element, elementsMap);

      const x = offsetX + (elMinX - minX) * scale;
      const y = offsetY + (elMinY - minY) * scale;
      const width = (elMaxX - elMinX) * scale;
      const height = (elMaxY - elMinY) * scale;

      if (appState.theme === "dark") {
        ctx.fillStyle = element.backgroundColor || "#3a3a3a";
        ctx.strokeStyle = element.strokeColor || "#888888";
      } else {
        ctx.fillStyle = element.backgroundColor || "#e0e0e0";
        ctx.strokeStyle = element.strokeColor || "#666666";
      }

      ctx.lineWidth = Math.max(0.5, element.strokeWidth * scale);

      if (element.backgroundColor && element.backgroundColor !== "transparent") {
        ctx.fillRect(x, y, width, height);
      }
      ctx.strokeRect(x, y, width, height);
    }

    const [vpMinX, vpMinY, vpMaxX, vpMaxY] = getVisibleSceneBounds(appState);

    const vpX = offsetX + (vpMinX - minX) * scale;
    const vpY = offsetY + (vpMinY - minY) * scale;
    const vpWidth = (vpMaxX - vpMinX) * scale;
    const vpHeight = (vpMaxY - vpMinY) * scale;

    ctx.strokeStyle = appState.theme === "dark" ? "#4c9aff" : "#1971c2";
    ctx.lineWidth = VIEWPORT_BOX_STROKE_WIDTH;
    ctx.strokeRect(vpX, vpY, vpWidth, vpHeight);

    ctx.fillStyle =
      appState.theme === "dark" ? "rgba(76, 154, 255, 0.1)" : "rgba(25, 113, 194, 0.1)";
    ctx.fillRect(vpX, vpY, vpWidth, vpHeight);
  }, [elements, elementsMap, sceneInfo, appState.theme, appState.scrollX, appState.scrollY, appState.zoom, appState.width, appState.height]);

  useEffect(() => {
    if (!isCollapsed) {
      renderMinimap();
    }
  }, [renderMinimap, isCollapsed]);

  const sceneToMinimap = useCallback(
    (sceneX: number, sceneY: number) => {
      if (!sceneInfo) {
        return { x: 0, y: 0 };
      }

      const { minX, minY, scale, offsetX, offsetY } = sceneInfo;

      return {
        x: offsetX + (sceneX - minX) * scale,
        y: offsetY + (sceneY - minY) * scale,
      };
    },
    [sceneInfo]
  );

  const minimapToScene = useCallback(
    (minimapX: number, minimapY: number) => {
      if (!sceneInfo) {
        return { x: 0, y: 0 };
      }

      const { minX, minY, scale, offsetX, offsetY } = sceneInfo;

      return {
        x: minX + (minimapX - offsetX) / scale,
        y: minY + (minimapY - offsetY) / scale,
      };
    },
    [sceneInfo]
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isDragging) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const minimapX = e.clientX - rect.left;
      const minimapY = e.clientY - rect.top;

      const { x: sceneX, y: sceneY } = minimapToScene(minimapX, minimapY);

      const targetScrollX = appState.width / 2 / appState.zoom.value - sceneX;
      const targetScrollY = appState.height / 2 / appState.zoom.value - sceneY;

      setAppState({
        scrollX: targetScrollX,
        scrollY: targetScrollY,
      });
    },
    [isDragging, minimapToScene, appState.width, appState.height, appState.zoom.value, setAppState]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!sceneInfo) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const minimapX = e.clientX - rect.left;
      const minimapY = e.clientY - rect.top;

      const [vpMinX, vpMinY, vpMaxX, vpMaxY] = getVisibleSceneBounds(appState);
      const { x: vpX, y: vpY } = sceneToMinimap(vpMinX, vpMinY);
      const { x: vpX2, y: vpY2 } = sceneToMinimap(vpMaxX, vpMaxY);
      const vpWidth = vpX2 - vpX;
      const vpHeight = vpY2 - vpY;

      if (
        minimapX >= vpX - VIEWPORT_BOX_STROKE_WIDTH &&
        minimapX <= vpX + vpWidth + VIEWPORT_BOX_STROKE_WIDTH &&
        minimapY >= vpY - VIEWPORT_BOX_STROKE_WIDTH &&
        minimapY <= vpY + vpHeight + VIEWPORT_BOX_STROKE_WIDTH
      ) {
        setIsDragging(true);
        dragStartRef.current = {
          x: minimapX,
          y: minimapY,
          scrollX: appState.scrollX,
          scrollY: appState.scrollY,
        };
      }
    },
    [appState, sceneInfo, sceneToMinimap]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!isDragging || !dragStartRef.current || !sceneInfo) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const minimapX = e.clientX - rect.left;
      const minimapY = e.clientY - rect.top;

      const deltaMinimapX = minimapX - dragStartRef.current.x;
      const deltaMinimapY = minimapY - dragStartRef.current.y;

      const { scale } = sceneInfo;

      const deltaSceneX = deltaMinimapX / scale;
      const deltaSceneY = deltaMinimapY / scale;

      setAppState({
        scrollX: dragStartRef.current.scrollX - deltaSceneX,
        scrollY: dragStartRef.current.scrollY - deltaSceneY,
      });
    },
    [isDragging, sceneInfo, setAppState]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseUp = () => {
        setIsDragging(false);
        dragStartRef.current = null;
      };
      window.addEventListener("mouseup", handleGlobalMouseUp);
      return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
    }
  }, [isDragging]);

  if (isCollapsed) {
    return (
      <div
        className={`Minimap Minimap--collapsed ${
          appState.theme === "dark" ? "Minimap--dark" : ""
        }`}
      >
        <button
          className="Minimap__toggle"
          onClick={() => setIsCollapsed(false)}
          title="展开小地图"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`Minimap ${appState.theme === "dark" ? "Minimap--dark" : ""} ${
        isDragging ? "Minimap--dragging" : ""
      }`}
    >
      <div className="Minimap__header">
        <span className="Minimap__title">小地图</span>
        <button
          className="Minimap__toggle"
          onClick={() => setIsCollapsed(true)}
          title="收起小地图"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <div className="Minimap__canvas-container">
        <canvas
          ref={canvasRef}
          width={MINIMAP_WIDTH}
          height={MINIMAP_HEIGHT}
          className="Minimap__canvas"
          onClick={handleCanvasClick}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        />
      </div>
    </div>
  );
};

export default Minimap;
