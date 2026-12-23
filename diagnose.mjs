import process from 'node:process';

console.log('');
console.log('========================================');
console.log('       MAKER-BOT DIAGNOSTIC BOOT');
console.log('========================================');
console.log('[MAKER-BOT] Node.js:', process.version);
console.log('[MAKER-BOT] Starting application...');
console.log('');

process.on('uncaughtException', (error) => {
    console.error('');
    console.error('========== UNCAUGHT EXCEPTION ==========');
    console.error('NAME:', error?.name);
    console.error('CODE:', error?.code);
    console.error('MESSAGE:', error?.message);
    console.error('STACK:', error?.stack || error);
    console.error('========================================');
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    console.error('');
    console.error('========== UNHANDLED REJECTION ==========');
    console.error('REASON:', reason);
    console.error('STACK:', reason?.stack || reason);
    console.error('========================================');
    process.exit(1);
});

try {
    console.log('[MAKER-BOT] Loading index.js...');

    await import('./index.js');

    console.log('[MAKER-BOT] index.js loaded successfully.');
} catch (error) {
    console.error('');
    console.error('========== MAKER-BOT BOOT FAILURE ==========');
    console.error('ERROR NAME:', error?.name);
    console.error('ERROR CODE:', error?.code);
    console.error('ERROR MESSAGE:', error?.message);
    console.error('FULL STACK TRACE:');
    console.error(error?.stack || error);
    console.error('============================================');

    process.exit(1);
}
