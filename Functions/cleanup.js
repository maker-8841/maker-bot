/**
 * Minimal cleanup stub - original Functions/ folder was missing from the repo.
 * Periodically cleans old message store files using existing lib helpers.
 */
const { cleanupOldMessages } = require('../lib/Store.js');

try {
  cleanupOldMessages();
  setInterval(() => {
    try {
      cleanupOldMessages();
    } catch (e) {
      console.log('[cleanup] error:', e.message);
    }
  }, 12 * 60 * 60 * 1000); // every 12 hours
  console.log('[cleanup] periodic message cleanup started');
} catch (e) {
  console.log('[cleanup] init skipped:', e.message);
}
