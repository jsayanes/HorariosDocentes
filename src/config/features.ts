export const FEATURE_FLAGS = {
  prototype: true,
  mockRepository: true,
  cloud: false,
  localDatabase: false,
  dragAndDrop: false,
  weeklyOverrides: true,
  authentication: false,
  encryption: false,
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

export function isFeatureEnabled(feature: FeatureFlag): boolean {
  return FEATURE_FLAGS[feature];
}
