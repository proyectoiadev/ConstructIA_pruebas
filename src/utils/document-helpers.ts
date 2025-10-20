// Helper utilities for document handling
// Ensures all documents ALWAYS open in new tab

/**
 * Opens a document URL in a new tab with security options
 * CRITICAL: ALWAYS forces new tab, never same page
 * @param url - Document URL to open
 * @param fileName - Optional file name for logging
 */
export const openDocumentInNewTab = (url: string, fileName?: string): void => {
  console.log(`📄 [DocumentHelper] Opening document in NEW TAB: ${fileName || url}`);
  
  // CRITICAL METHOD 1: Create temporary anchor with target="_blank"
  const tempLink = document.createElement('a');
  tempLink.href = url;
  tempLink.target = '_blank';
  tempLink.rel = 'noopener noreferrer';
  tempLink.style.display = 'none';
  
  document.body.appendChild(tempLink);
  tempLink.click();
  document.body.removeChild(tempLink);
  
  console.log('✅ [DocumentHelper] Document opened in new tab via anchor method');
  
  // CRITICAL METHOD 2: Also try window.open as backup
  setTimeout(() => {
    try {
      const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
      if (!newWindow) {
        console.warn('⚠️ [DocumentHelper] window.open returned null - might be blocked');
      } else {
        console.log('✅ [DocumentHelper] window.open succeeded as backup');
      }
    } catch (err) {
      console.warn('⚠️ [DocumentHelper] window.open failed:', err);
    }
  }, 100);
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
