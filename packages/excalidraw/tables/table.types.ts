import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

export type TableElements = readonly NonDeletedExcalidrawElement[];

export type TableConfig = {
  rows: number;
  cols: number;
  hasHeader: boolean;
  cellWidth: number;
  cellHeight: number;
  headerHeight: number;
  borderColor: string;
  headerBgColor: string;
  cellBgColor: string;
};

export const DEFAULT_TABLE_CONFIG: TableConfig = {
  rows: 3,
  cols: 3,
  hasHeader: true,
  cellWidth: 120,
  cellHeight: 60,
  headerHeight: 40,
  borderColor: "#000000",
  headerBgColor: "#f0f0f0",
  cellBgColor: "#ffffff",
};
