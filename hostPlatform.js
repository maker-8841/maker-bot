import { getCachedSettings } from './settingsCache.js';

/** Always false — Toxic hosting / trial detection removed for Dml–md */
export async function isToxicHosting() {
  return false;
}

export async function detectHostingPlatform(fallbackLabel) {
  return fallbackLabel || 'Dml–md';
}
