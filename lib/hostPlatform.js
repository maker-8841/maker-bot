/** Detect the actual hosting provider; use the OS label only as a fallback. */
export async function isToxicHosting() {
  return false;
}

export async function detectHostingPlatform(fallbackLabel) {
  const configured = String(process.env.HOSTING_PLATFORM || '').trim();
  if (configured) return configured;
  if (process.env.DYNO || process.env.HEROKU_APP_NAME || process.env.HEROKU_RELEASE_CREATED_AT) return 'Heroku';
  if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) return 'Railway';
  if (process.env.RENDER || process.env.RENDER_SERVICE_ID) return 'Render';
  if (process.env.KATABUMP || process.env.KATABUMP_SERVER_ID) return 'KataBump';
  if (process.env.REPL_ID) return 'Replit';
  if (process.env.VERCEL) return 'Vercel';
  return fallbackLabel || 'Unknown hosting';
}
