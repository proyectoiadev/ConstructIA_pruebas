// Helper utilities for document handling
// Ensures all documents ALWAYS open in new tab

/**
 * Opens a document URL in a new tab with security options
 * @param url - Document URL to open
 * @param fileName - Optional file name for logging
 */
export const openDocumentInNewTab = (url: string, fileName?: string): void => {
  console.log(`📄 [DocumentHelper] Opening document in new tab: ${fileName || url}`);
  
  // CRITICAL: Always open in new tab with security options
  const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
  
  if (!newWindow) {
    console.error('❌ [DocumentHelper] Popup blocked or error opening document');
    alert('⚠️ No se pudo abrir el documento.\n\nPor favor, permite ventanas emergentes en tu navegador y vuelve a intentarlo.');
  } else {
    console.log('✅ [DocumentHelper] Document opened successfully in new tab');
  }
};

/**
 * Downloads a document
 * @param url - Document URL
 * @param fileName - File name for download
 */
export const downloadDocument = (url: string, fileName: string): void => {
  console.log(`⬇️ [DocumentHelper] Downloading: ${fileName}`);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.target = '_blank';  // Fallback to new tab if download fails
  link.rel = 'noopener noreferrer';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  console.log('✅ [DocumentHelper] Download initiated');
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
