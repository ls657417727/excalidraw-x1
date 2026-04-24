import { FONT_FAMILY, FONT_SIZES } from "@excalidraw/common";
import { randomId } from "@excalidraw/common";

import {
  newElement,
  newTextElement,
  newElementWith,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { commonTableProps } from "./table.constants";

import type { TableConfig, TableElements } from "./table.types";

const getRowY = (
  rowIndex: number,
  hasHeader: boolean,
  headerHeight: number,
  cellHeight: number,
): number => {
  if (rowIndex === 0) {
    return 0;
  }
  if (hasHeader) {
    return headerHeight + (rowIndex - 1) * cellHeight;
  }
  return rowIndex * cellHeight;
};

export const renderTable = (
  config: TableConfig,
  x: number,
  y: number,
): TableElements => {
  const { rows, cols, hasHeader, cellWidth, cellHeight, headerHeight, borderColor, headerBgColor, cellBgColor } = config;
  const groupId = randomId();
  const tableElements: NonDeletedExcalidrawElement[] = [];
  
  for (let rowIndex = 0; rowIndex < rows; rowIndex++) {
    for (let colIndex = 0; colIndex < cols; colIndex++) {
      const cellX = x + colIndex * cellWidth;
      const cellY = y + getRowY(rowIndex, hasHeader, headerHeight, cellHeight);
      const isHeader = hasHeader && rowIndex === 0;
      const currentHeight = isHeader ? headerHeight : cellHeight;
      const bgColor = isHeader ? headerBgColor : cellBgColor;
      
      let cellRect = newElement({
        ...commonTableProps,
        type: "rectangle",
        strokeColor: borderColor,
        backgroundColor: bgColor,
        x: cellX,
        y: cellY,
        width: cellWidth,
        height: currentHeight,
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
        y: cellY + currentHeight / 2,
        width: cellWidth - 8,
        height: currentHeight - 8,
        groupIds: [groupId],
        textAlign: "center",
        verticalAlign: "middle",
        containerId: cellRect.id,
        autoResize: false,
        fontFamily: isHeader ? FONT_FAMILY["Lilita One"] : commonTableProps.fontFamily,
        fontSize: isHeader ? FONT_SIZES.md : commonTableProps.fontSize,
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
