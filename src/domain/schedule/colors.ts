import {
  CLASS_TEXT_COLOR_DARK,
  CLASS_TEXT_COLOR_LIGHT,
  DEFAULT_CLASS_COLOR,
} from "./color-constants";

import type { BaseClass, Institution, StudentGroup, Subject, WeeklyExtraClass } from "./types";

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const WHITE = "#FFFFFF";

export function isHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value);
}

export function normalizeColor(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim();

  return isHexColor(normalized) ? normalized.toUpperCase() : undefined;
}

export function getReadableTextColor(background: string): string {
  const color = normalizeColor(background) ?? DEFAULT_CLASS_COLOR;
  const lightContrast = getContrastRatio(color, CLASS_TEXT_COLOR_LIGHT);
  const darkContrast = getContrastRatio(color, CLASS_TEXT_COLOR_DARK);

  return darkContrast >= lightContrast
    ? CLASS_TEXT_COLOR_DARK
    : CLASS_TEXT_COLOR_LIGHT;
}

export function getContrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(normalizeColor(first) ?? DEFAULT_CLASS_COLOR);
  const secondLuminance = relativeLuminance(normalizeColor(second) ?? DEFAULT_CLASS_COLOR);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

export type AccessibleClassPalette = {
  accent: string;
  accentText: string;
  surface: string;
  foreground: string;
  mutedForeground: string;
};

/**
 * Conserva el color elegido como identidad, pero lo lleva a una superficie
 * clara para que textos largos y controles mantengan contraste estable.
 */
export function getAccessibleClassPalette(color: string): AccessibleClassPalette {
  const accent = normalizeColor(color) ?? DEFAULT_CLASS_COLOR;
  const surface = mixHexColors(accent, WHITE, 0.9);

  return {
    accent,
    accentText: getReadableTextColor(accent),
    surface,
    foreground: CLASS_TEXT_COLOR_DARK,
    mutedForeground: mixHexColors(CLASS_TEXT_COLOR_DARK, surface, 0.28),
  };
}

export function resolveClassColor(input: {
  classColor?: BaseClass["color"] | WeeklyExtraClass["color"];
  group?: Pick<StudentGroup, "color">;
  subject?: Pick<Subject, "color">;
  institution?: Pick<Institution, "color">;
}): string {
  return (
    normalizeColor(input.classColor) ??
    normalizeColor(input.group?.color) ??
    normalizeColor(input.subject?.color) ??
    normalizeColor(input.institution?.color) ??
    DEFAULT_CLASS_COLOR
  );
}

function relativeLuminance(color: string): number {
  const channels = [color.slice(1, 3), color.slice(3, 5), color.slice(5, 7)]
    .map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) =>
      channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    );

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function mixHexColors(first: string, second: string, secondWeight: number): string {
  const channel = (start: number) => {
    const firstValue = Number.parseInt(first.slice(start, start + 2), 16);
    const secondValue = Number.parseInt(second.slice(start, start + 2), 16);
    return Math.round(firstValue * (1 - secondWeight) + secondValue * secondWeight)
      .toString(16)
      .padStart(2, "0");
  };

  return `#${channel(1)}${channel(3)}${channel(5)}`.toUpperCase();
}
