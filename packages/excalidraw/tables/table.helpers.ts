import { randomId } from "@excalidraw/common";

import {
  newElement,
  newTextElement,
  newElementWith,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { commonTableProps } from "./table.constants";

import type { TableConfig, TableElements } from "./table.types";

export const renderTable = (
  config: TableConfig,
  x: number,
  y: number,
): TableElements => {
  const { rows, cols, hasHeader, cellWidth, cellHeight, borderColor, headerBgColor, cellBgColor } = config;
  const groupId = randomId();
  const tableElements: NonDeletedExcalidrawElement[] = [];
  
  for (let rowIndex = 0; rowIndex < rows; rowIndex++) {
    for (let colIndex = 0; colIndex < cols; colIndex++) {
      const cellX = x + colIndex * cellWidth;
      const cellY = y + rowIndex * cellHeight;
      const isHeader = hasHeader && rowIndex === 0;
      const bgColor = isHeader ? headerBgColor : cellBgColor;
      
      let cellRect = newElement({
        ...commonTableProps,
        type: "rectangle",
        strokeColor: borderColor,
        backgroundColor: bgColor,
        x: cellX,
        y: cellY,
        width: cellWidth,
        height: cellHeight,
        groupIds: [groupId],
        customData: {
          type: "table",
          row: rowIndex,
          col: colIndex,
          isHeader,
          tableGroupId: groupId,
        },
      });
      
      const textElement = newTextElement({
        ...commonTableProps,
        text: "",
        x: cellX + cellWidth / 2,
        y: cellY + cellHeight / 2,
        width: cellWidth - 8,
        height: cellHeight - 8,
        groupIds: [groupId],
        textAlign: "center",
        verticalAlign: "middle",
        containerId: cellRect.id,
        autoResize: false,
        customData: {
          type: "table-text",
          row: rowIndex,
          col: colIndex,
          isHeader,
          tableGroupId: groupId,
        },
      });
      
      cellRect = newElementWith(cellRect, {
        boundElements: [{ type: "text", id: textElement.id }],
      });
      
      tableElements.push(cellRect);
      tableElements.push(textElement);
    }
  }
  
  return tableElements;
};
