// ============================================================================
// DIRECTRIZ ESTRICTA DE CONSTRUCTIA
// ============================================================================
// REGLA OBLIGATORIA: Todos los documentos, archivos, PDFs, imágenes, etc.
// DEBEN abrirse SIEMPRE en una NUEVA PESTAÑA del navegador.
//
// NUNCA se debe permitir que un documento se abra en la misma pestaña
// que la aplicación, ya que esto interrumpe el flujo de trabajo del usuario.
//
// MÉTODOS APROBADOS:
// 1. target="_blank" en anchors
// 2. window.open() con '_blank'
// 3. Combinación de ambos (recomendado)
//
// MÉTODOS PROHIBIDOS:
// ❌ Navegación directa (location.href = url)
// ❌ Anchors sin target="_blank"
// ❌ window.open() sin '_blank'
// ❌ iframes que reemplacen contenido
// ============================================================================

/**
 * Opens a document URL in a new tab with security options
 * CRITICAL: ALWAYS forces new tab, never same page
 * Uses multiple methods to ensure new tab behavior
 * @param url - Document URL to open
 * @param fileName - Optional file name for logging
 */
export const openDocumentInNewTab = (url: string, fileName?: string): void => {
  console.log(`📄 [DocumentHelper] FORCING document to open in NEW TAB: ${fileName || url}`);
  
  // CRITICAL METHOD 1: Create temporary anchor with target="_blank" (most reliable)
  const tempLink = document.createElement('a');
  tempLink.href = url;
  tempLink.target = '_blank';           // ← FORCES new tab
  tempLink.rel = 'noopener noreferrer'; // Security
  tempLink.style.display = 'none';
  
  // Add to DOM
  document.body.appendChild(tempLink);
  
  // Programmatic click
  tempLink.click();
  
  // Remove from DOM after delay
  setTimeout(() => {
    if (tempLink.parentNode) {
      document.body.removeChild(tempLink);
    }
  }, 100);
  
  console.log('✅ [DocumentHelper] Method 1 executed: Anchor click with target="_blank"');
  
  // CRITICAL METHOD 2: window.open as double backup
  // This runs 150ms after to ensure it doesn't interfere with Method 1
  setTimeout(() => {
    try {
      const newWindow = window.open(url, '_blank', 'noopener,noreferrer,width=1200,height=800');
      if (newWindow) {
        console.log('✅ [DocumentHelper] Method 2 succeeded: window.open backup');
        // Focus the new window
        newWindow.focus();
      } else {
        console.warn('⚠️ [DocumentHelper] Method 2: window.open returned null (might be blocked by popup blocker)');
      }
    } catch (err) {
      console.warn('⚠️ [DocumentHelper] Method 2 failed:', err);
    }
  }, 150);
};

/**
 * Downloads a document
 * CRITICAL: Uses target="_blank" to ensure download opens in new tab if browser can't force download
 * @param url - Document URL
 * @param fileName - File name for download
 */
export const downloadDocument = (url: string, fileName: string): void => {
  console.log(`⬇️ [DocumentHelper] Downloading: ${fileName}`);
  
  // CRITICAL: ALWAYS include target="_blank" even for downloads
  // If browser can't force download (e.g., PDF), it will open in new tab instead of same page
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.target = '_blank';              // ← CRITICAL: Forces new tab if download fails
  link.rel = 'noopener noreferrer';    // Security
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  
  // Remove after delay
  setTimeout(() => {
    if (link.parentNode) {
      document.body.removeChild(link);
    }
  }, 100);
  
  console.log('✅ [DocumentHelper] Download initiated (or opened in new tab if download not supported)');
};

/**
 * Security options for window.open
 */
export const DOCUMENT_WINDOW_OPTIONS = 'noopener,noreferrer,width=1200,height=800,scrollbars=yes,resizable=yes';

/**
 * Check if popup blockers might interfere
 */
export const checkPopupBlocker = (): boolean => {
  try {
    const testWindow = window.open('', '_blank', 'width=1,height=1');
    if (testWindow) {
      testWindow.close();
      return false; // No blocker
    }
    return true; // Blocked
  } catch {
    return true; // Blocked
  }
};
