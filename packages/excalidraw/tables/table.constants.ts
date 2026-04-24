import {
  COLOR_PALETTE,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  VERTICAL_ALIGN,
} from "@excalidraw/common";

export const commonTableProps = {
  fillStyle: "solid" as const,
  fontFamily: DEFAULT_FONT_FAMILY,
  fontSize: DEFAULT_FONT_SIZE,
  opacity: 100,
  roughness: 0,
  strokeColor: COLOR_PALETTE.black,
  roundness: null,
  strokeStyle: "solid" as const,
  strokeWidth: 1,
  verticalAlign: VERTICAL_ALIGN.MIDDLE,
  locked: false,
} as const;

export const DEFAULT_CELL_WIDTH = 120;
export const DEFAULT_CELL_HEIGHT = 60;
export const DEFAULT_HEADER_HEIGHT = 40;
export const DEFAULT_ROWS = 3;
export const DEFAULT_COLS = 3;
export const DEFAULT_HAS_HEADER = true;
