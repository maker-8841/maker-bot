
try {
    console.log('[MAKER BOT] Starting diagnostic boot...');
    await import('./index.js');
} catch (error) {
    console.error('\n========== MAKER BOT BOOT FAILURE ==========');
    console.error('ERROR NAME:', error?.name);
    console.error('ERROR CODE:', error?.code);
    console.error('ERROR MESSAGE:', error?.message);
    console.error('FULL STACK TRACE:\n', error?.stack || error);
    console.error('============================================\n');
    process.exitCode = 1;
}
