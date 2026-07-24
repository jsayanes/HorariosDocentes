import {
  CLASS_TEXT_COLOR_DARK,
  CLASS_TEXT_COLOR_LIGHT,
  DEFAULT_CLASS_COLOR,
} from "./color-constants";

import type { BaseClass, Institution, StudentGroup, Subject, WeeklyExtraClass } from "./types";

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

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
  const red = Number.parseInt(color.slice(1, 3), 16) / 255;
  const green = Number.parseInt(color.slice(3, 5), 16) / 255;
  const blue = Number.parseInt(color.slice(5, 7), 16) / 255;
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

  return luminance > 0.58 ? CLASS_TEXT_COLOR_DARK : CLASS_TEXT_COLOR_LIGHT;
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
