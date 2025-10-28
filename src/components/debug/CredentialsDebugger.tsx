/**
 * Debugging component para verificar eventos de credenciales
 * Agregar temporalmente a cualquier página para debugging
 */

import React, { useEffect } from 'react';

export default function CredentialsDebugger() {
  useEffect(() => {
    const handleCredentialsEvent = (event: any) => {
      console.log('🐛 [CredentialsDebugger] Event received:', event.type);
      console.log('🐛 [CredentialsDebugger] Event detail:', event.detail);
      console.log('🐛 [CredentialsDebugger] Timestamp:', new Date().toLocaleTimeString());
    };

    // Escuchar el evento
    window.addEventListener('constructia-credentials-updated', handleCredentialsEvent);

    console.log('🐛 [CredentialsDebugger] Event listener registered for constructia-credentials-updated');

    return () => {
      window.removeEventListener('constructia-credentials-updated', handleCredentialsEvent);
      console.log('🐛 [CredentialsDebugger] Event listener removed');
    };
  }, []);

  const testEvent = () => {
    console.log('🐛 [CredentialsDebugger] Dispatching test event...');
    window.dispatchEvent(new CustomEvent('constructia-credentials-updated', {
      detail: { 
        tenantId: 'test-tenant', 
        timestamp: Date.now(), 
        action: 'test',
        platform: 'test-platform'
      }
    }));
  };

  return (
    <div style={{ 
      position: 'fixed', 
      top: '10px', 
      right: '10px', 
      background: 'yellow', 
      padding: '10px', 
      border: '2px solid red',
      zIndex: 9999
    }}>
      <h4>Credentials Debugger</h4>
      <button 
        onClick={testEvent}
        style={{ 
          background: 'blue', 
          color: 'white', 
          padding: '5px 10px',
          border: 'none',
          cursor: 'pointer'
        }}
      >
        Test Event
      </button>
      <p style={{ fontSize: '12px', margin: '5px 0' }}>
        Check console for events
      </p>
    </div>
  );
}