export type Theme = "light" | "dark";

export const axisLabelFill = (theme: Theme) => (theme === "light" ? 0x334155 : 0xb0b8c4);
export const axisLabelFillSecondary = (theme: Theme) => (theme === "light" ? 0x475569 : 0x94a3b8);
export const legendLabelFill = (theme: Theme) => (theme === "light" ? 0x1e293b : 0xe2e8f0);
export const gridStroke = (theme: Theme) => (theme === "light" ? 0xcbd5e1 : 0x334155);
export const cursorStroke = (theme: Theme) => (theme === "light" ? 0x94a3b8 : 0x475569);
export const pieLabelFill = (theme: Theme) => (theme === "light" ? 0x1e293b : 0xe2e8f0);
export const pieTickStroke = (theme: Theme) => (theme === "light" ? 0x64748b : 0x94a3b8);
