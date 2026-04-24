import React, { useState } from "react";

import { COLOR_PALETTE } from "@excalidraw/common";

import { useUIAppState } from "../context/ui-appState";
import { DEFAULT_TABLE_CONFIG, renderTable, type TableConfig } from "../tables";
import { t } from "../i18n";
import { exportToSvg } from "../scene/export";

import { useApp } from "./App";
import { Dialog } from "./Dialog";

import "./TableDialog.scss";

export const TableDialog = ({
  onClose,
}: {
  onClose: () => void;
}) => {
  const { onInsertElements, focusContainer } = useApp();
  const { theme } = useUIAppState();
  const [config, setConfig] = useState<TableConfig>({
    ...DEFAULT_TABLE_CONFIG,
    borderColor: COLOR_PALETTE.black,
    headerBgColor: COLOR_PALETTE.gray[0],
    cellBgColor: COLOR_PALETTE.white,
  });
  
  const handleConfigChange = (key: keyof TableConfig, value: number | boolean | string) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };
  
  const handleClose = () => {
    if (onClose) {
      onClose();
    }
  };
  
  const handleInsert = () => {
    const elements = renderTable(config, 0, 0);
    onInsertElements(elements);
    onClose();
    focusContainer();
  };
  
  return (
    <Dialog
      size="regular"
      onCloseRequest={handleClose}
      title={t("labels.insertTable")}
      className={"TableDialog"}
    >
      <div className="TableDialog__content">
        <div className="TableDialog__form">
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableRows")}
            </label>
            <input
              type="number"
              min="1"
              max="20"
              value={config.rows}
              onChange={(e) => handleConfigChange("rows", Math.min(20, Math.max(1, parseInt(e.target.value) || 1)))}
              className="TableDialog__input"
            />
          </div>
          
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableColumns")}
            </label>
            <input
              type="number"
              min="1"
              max="10"
              value={config.cols}
              onChange={(e) => handleConfigChange("cols", Math.min(10, Math.max(1, parseInt(e.target.value) || 1)))}
              className="TableDialog__input"
            />
          </div>
          
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableHasHeader")}
            </label>
            <input
              type="checkbox"
              checked={config.hasHeader}
              onChange={(e) => handleConfigChange("hasHeader", e.target.checked)}
              className="TableDialog__checkbox"
            />
          </div>
          
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableBorderColor")}
            </label>
            <input
              type="color"
              value={config.borderColor}
              onChange={(e) => handleConfigChange("borderColor", e.target.value)}
              className="TableDialog__colorInput"
            />
          </div>
          
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableHeaderBgColor")}
            </label>
            <input
              type="color"
              value={config.headerBgColor}
              onChange={(e) => handleConfigChange("headerBgColor", e.target.value)}
              className="TableDialog__colorInput"
            />
          </div>
          
          <div className="TableDialog__formRow">
            <label className="TableDialog__label">
              {t("labels.tableCellBgColor")}
            </label>
            <input
              type="color"
              value={config.cellBgColor}
              onChange={(e) => handleConfigChange("cellBgColor", e.target.value)}
              className="TableDialog__colorInput"
            />
          </div>
        </div>
        
        <div className="TableDialog__actions">
          <button
            type="button"
            className="TableDialog__button TableDialog__button--primary"
            onClick={handleInsert}
          >
            {t("buttons.insert")}
          </button>
          <button
            type="button"
            className="TableDialog__button TableDialog__button--secondary"
            onClick={handleClose}
          >
            {t("buttons.cancel")}
          </button>
        </div>
      </div>
    </Dialog>
  );
};
