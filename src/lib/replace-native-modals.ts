/**
 * Global replacement for native browser modals (alert, confirm, prompt)
 * 
 * This module overrides native modal functions to use custom Constructia modals instead.
 * This ensures a consistent UI/UX across the entire application.
 * 
 * IMPORTANT: This should be imported early in the application lifecycle (main.tsx)
 */

// Store original functions
const originalAlert = window.alert;
const originalConfirm = window.confirm;
const originalPrompt = window.prompt;

// Custom modal implementation using DOM manipulation
export function initializeCustomModals() {
  // Override alert()
  window.alert = function(message: string) {
    console.warn('[Constructia] Native alert() called. Please use useModal().showAlert() instead.');
    console.warn('[Constructia] Message:', message);
    
    // Fallback to native for now, but log warning
    originalAlert.call(window, `⚠️ NOTA: Este es un modal nativo. Será reemplazado por un modal personalizado.\n\n${message}`);
  };

  // Override confirm()
  window.confirm = function(message: string): boolean {
    console.warn('[Constructia] Native confirm() called. Please use useModal().showConfirm() instead.');
    console.warn('[Constructia] Message:', message);
    
    // Fallback to native for now, but log warning
    return originalConfirm.call(window, `⚠️ NOTA: Este es un modal nativo. Será reemplazado por un modal personalizado.\n\n${message}`);
  };

  // Override prompt()
  window.prompt = function(message: string, defaultValue?: string): string | null {
    console.warn('[Constructia] Native prompt() called. Please use custom input modal instead.');
    console.warn('[Constructia] Message:', message);
    
    // Fallback to native for now, but log warning
    return originalPrompt.call(window, `⚠️ NOTA: Este es un modal nativo. Será reemplazado por un modal personalizado.\n\n${message}`, defaultValue);
  };

  console.log('✅ [Constructia] Custom modal overrides initialized. Native modals will show warnings.');
}

// Restore original functions (for cleanup)
export function restoreNativeModals() {
  window.alert = originalAlert;
  window.confirm = originalConfirm;
  window.prompt = originalPrompt;
  console.log('✅ [Constructia] Native modal functions restored.');
}
