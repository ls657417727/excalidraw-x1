import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";

import {
  getCommonBounds,
  getElementBounds,
  getElementAbsoluteCoords,
  getVisibleSceneBounds,
} from "@excalidraw/element";
import { arrayToMap } from "@excalidraw/common";
import type {
  ExcalidrawElement,
  ExcalidrawLinearElement,
  ExcalidrawFreeDrawElement,
} from "@excalidraw/element/types";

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

interface SceneInfo {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  sceneWidth: number;
  sceneHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

const getMinimapCoordinates = (
  element: ExcalidrawElement,
  elementsMap: Map<string, ExcalidrawElement>,
  sceneInfo: SceneInfo
) => {
  const { minX, minY, scale, offsetX, offsetY } = sceneInfo;
  const [x1, y1, x2, y2] = getElementBounds(element, elementsMap);

  return {
    x: offsetX + (x1 - minX) * scale,
    y: offsetY + (y1 - minY) * scale,
    width: (x2 - x1) * scale,
    height: (y2 - y1) * scale,
  };
};

const drawRectangle = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  ctx.fillRect(x, y, width, height);
  ctx.strokeRect(x, y, width, height);
};

const drawEllipse = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const radiusX = width / 2;
  const radiusY = height / 2;

  ctx.beginPath();
  ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
};

const drawDiamond = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  const centerX = x + width / 2;
  const centerY = y + height / 2;

  ctx.beginPath();
  ctx.moveTo(centerX, y);
  ctx.lineTo(x + width, centerY);
  ctx.lineTo(centerX, y + height);
  ctx.lineTo(x, centerY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

const drawLinearElement = (
  ctx: CanvasRenderingContext2D,
  element: ExcalidrawLinearElement,
  elementsMap: Map<string, ExcalidrawElement>,
  sceneInfo: SceneInfo
) => {
  const { minX, minY, scale, offsetX, offsetY } = sceneInfo;
  const [x1, y1, x2, y2] = getElementAbsoluteCoords(element, elementsMap);

  const minimapX1 = offsetX + (x1 - minX) * scale;
  const minimapY1 = offsetY + (y1 - minY) * scale;
  const minimapX2 = offsetX + (x2 - minX) * scale;
  const minimapY2 = offsetY + (y2 - minY) * scale;

  ctx.beginPath();
  ctx.moveTo(minimapX1, minimapY1);
  ctx.lineTo(minimapX2, minimapY2);
  ctx.stroke();
};

const drawFreeDrawElement = (
  ctx: CanvasRenderingContext2D,
  element: ExcalidrawFreeDrawElement,
  sceneInfo: SceneInfo
) => {
  const { minX, minY, scale, offsetX, offsetY } = sceneInfo;

  if (!element.points || element.points.length < 2) {
    const { x, y, width, height } = getMinimapCoordinates(element, new Map(), sceneInfo);
    ctx.strokeRect(x, y, width, height);
    return;
  }

  const baseX = element.x;
  const baseY = element.y;

  ctx.beginPath();

  for (let i = 0; i < element.points.length; i++) {
    const point = element.points[i];
    const sceneX = baseX + point[0];
    const sceneY = baseY + point[1];
    const minimapX = offsetX + (sceneX - minX) * scale;
    const minimapY = offsetY + (sceneY - minY) * scale;

    if (i === 0) {
      ctx.moveTo(minimapX, minimapY);
    } else {
      ctx.lineTo(minimapX, minimapY);
    }
  }

  ctx.stroke();
};

const drawTextElement = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(x, y, width, height);
  ctx.strokeRect(x, y, width, height);
};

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

  const sceneInfo: SceneInfo | null = useMemo(() => {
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

    for (const element of elements) {
      const { x, y, width, height } = getMinimapCoordinates(element, elementsMap, sceneInfo);

      const backgroundColor = element.backgroundColor || (appState.theme === "dark" ? "#3a3a3a" : "#e0e0e0");
      const strokeColor = element.strokeColor || (appState.theme === "dark" ? "#888888" : "#666666");

      ctx.fillStyle = backgroundColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(0.5, element.strokeWidth * sceneInfo.scale);

      const shouldFill = backgroundColor && backgroundColor !== "transparent";

      switch (element.type) {
        case "rectangle":
        case "iframe":
        case "embeddable":
        case "image":
          if (shouldFill) {
            drawRectangle(ctx, x, y, width, height);
          } else {
            ctx.strokeRect(x, y, width, height);
          }
          break;

        case "ellipse":
          if (shouldFill) {
            drawEllipse(ctx, x, y, width, height);
          } else {
            const centerX = x + width / 2;
            const centerY = y + height / 2;
            const radiusX = width / 2;
            const radiusY = height / 2;
            ctx.beginPath();
            ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;

        case "diamond":
          if (shouldFill) {
            drawDiamond(ctx, x, y, width, height);
          } else {
            const centerX = x + width / 2;
            const centerY = y + height / 2;
            ctx.beginPath();
            ctx.moveTo(centerX, y);
            ctx.lineTo(x + width, centerY);
            ctx.lineTo(centerX, y + height);
            ctx.lineTo(x, centerY);
            ctx.closePath();
            ctx.stroke();
          }
          break;

        case "line":
        case "arrow":
          drawLinearElement(ctx, element, elementsMap, sceneInfo);
          break;

        case "freedraw":
          drawFreeDrawElement(ctx, element, sceneInfo);
          break;

        case "text":
          drawTextElement(ctx, x, y, width, height);
          break;

        default:
          ctx.strokeRect(x, y, width, height);
          break;
      }
    }

    const [vpMinX, vpMinY, vpMaxX, vpMaxY] = getVisibleSceneBounds(appState);

    const vpX = sceneInfo.offsetX + (vpMinX - sceneInfo.minX) * sceneInfo.scale;
    const vpY = sceneInfo.offsetY + (vpMinY - sceneInfo.minY) * sceneInfo.scale;
    const vpWidth = (vpMaxX - vpMinX) * sceneInfo.scale;
    const vpHeight = (vpMaxY - vpMinY) * sceneInfo.scale;

    ctx.save();
    ctx.strokeStyle = appState.theme === "dark" ? "#4c9aff" : "#1971c2";
    ctx.lineWidth = VIEWPORT_BOX_STROKE_WIDTH;
    ctx.strokeRect(vpX, vpY, vpWidth, vpHeight);

    ctx.fillStyle =
      appState.theme === "dark" ? "rgba(76, 154, 255, 0.1)" : "rgba(25, 113, 194, 0.1)";
    ctx.fillRect(vpX, vpY, vpWidth, vpHeight);
    ctx.restore();
  }, [elements, elementsMap, sceneInfo, appState]);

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

      return {
        x: sceneInfo.offsetX + (sceneX - sceneInfo.minX) * sceneInfo.scale,
        y: sceneInfo.offsetY + (sceneY - sceneInfo.minY) * sceneInfo.scale,
      };
    },
    [sceneInfo]
  );

  const minimapToScene = useCallback(
    (minimapX: number, minimapY: number) => {
      if (!sceneInfo) {
        return { x: 0, y: 0 };
      }

      return {
        x: sceneInfo.minX + (minimapX - sceneInfo.offsetX) / sceneInfo.scale,
        y: sceneInfo.minY + (minimapY - sceneInfo.offsetY) / sceneInfo.scale,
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

      const deltaSceneX = deltaMinimapX / sceneInfo.scale;
      const deltaSceneY = deltaMinimapY / sceneInfo.scale;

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
          type="button"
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
          type="button"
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
