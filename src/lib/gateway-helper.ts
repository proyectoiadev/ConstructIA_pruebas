/**
 * Gateway Helper
 * Funciones auxiliares para gestionar pasarelas de pago
 */

import { getAllPaymentGateways } from './supabase';
import type { PaymentGateway } from '../types';

/**
 * Obtiene una pasarela activa por su tipo
 * @param type Tipo de pasarela ('stripe', 'sepa', 'paypal', 'bizum')
 * @returns Pasarela activa o null si no existe
 */
export const getActiveGatewayByType = async (
  type: 'stripe' | 'sepa' | 'paypal' | 'bizum'
): Promise<PaymentGateway | null> => {
  try {
    const gateways = await getAllPaymentGateways();
    const activeGateway = gateways.find(g => 
      g.type.toLowerCase() === type.toLowerCase() && 
      g.status === 'active'
    );
    
    if (!activeGateway) {
      console.warn(`[GatewayHelper] No active gateway found for type: ${type}`);
      return null;
    }
    
    console.log(`[GatewayHelper] Found active gateway for ${type}:`, activeGateway.name);
    return activeGateway;
  } catch (error) {
    console.error(`[GatewayHelper] Error getting gateway by type ${type}:`, error);
    return null;
  }
};

/**
 * Obtiene el nombre de una pasarela activa por su tipo
 * @param type Tipo de pasarela
 * @returns Nombre de la pasarela o el tipo como fallback
 */
export const getGatewayNameByType = async (type: string): Promise<string> => {
  try {
    const gateway = await getActiveGatewayByType(type as any);
    return gateway?.name || type;
  } catch (error) {
    console.error(`[GatewayHelper] Error getting gateway name by type ${type}:`, error);
    return type;
  }
};

/**
 * Obtiene todas las pasarelas activas
 * @returns Array de pasarelas activas
 */
export const getAllActiveGateways = async (): Promise<PaymentGateway[]> => {
  try {
    const gateways = await getAllPaymentGateways();
    const activeGateways = gateways.filter(g => g.status === 'active');
    console.log(`[GatewayHelper] Found ${activeGateways.length} active gateways`);
    return activeGateways;
  } catch (error) {
    console.error('[GatewayHelper] Error getting active gateways:', error);
    return [];
  }
};

/**
 * Obtiene múltiples pasarelas activas por tipo
 * @param types Array de tipos de pasarela
 * @returns Objeto con pasarelas por tipo
 */
export const getActiveGatewaysByTypes = async (
  types: Array<'stripe' | 'sepa' | 'paypal' | 'bizum'>
): Promise<Record<string, PaymentGateway | null>> => {
  try {
    const gateways = await getAllPaymentGateways();
    const result: Record<string, PaymentGateway | null> = {};
    
    for (const type of types) {
      const gateway = gateways.find(g => 
        g.type.toLowerCase() === type.toLowerCase() && 
        g.status === 'active'
      );
      result[type] = gateway || null;
    }
    
    console.log('[GatewayHelper] Retrieved gateways by types:', Object.keys(result));
    return result;
  } catch (error) {
    console.error('[GatewayHelper] Error getting gateways by types:', error);
    return {};
  }
};

/**
 * Valida si una pasarela está activa y configurada
 * @param gateway Objeto de pasarela
 * @returns true si está activa y configurada
 */
export const isGatewayConfigured = (gateway: PaymentGateway | null): boolean => {
  if (!gateway) return false;
  
  return (
    gateway.status === 'active' &&
    gateway.name !== '' &&
    (
      gateway.commission_percentage > 0 ||
      gateway.commission_fixed > 0 ||
      (gateway.commission_periods && gateway.commission_periods.length > 0)
    )
  );
};

/**
 * Obtiene el logo de una pasarela por tipo
 * @param type Tipo de pasarela
 * @returns Base64 del logo o null
 */
export const getGatewayLogoByType = async (type: string): Promise<string | null> => {
  try {
    const gateway = await getActiveGatewayByType(type as any);
    return gateway?.logo_base64 || null;
  } catch (error) {
    console.error(`[GatewayHelper] Error getting gateway logo by type ${type}:`, error);
    return null;
  }
};

/**
 * Calcula la comisión de una pasarela para un monto dado
 * @param gateway Objeto de pasarela
 * @param amount Monto de la transacción
 * @param transactionDate Fecha de la transacción (opcional)
 * @returns Comisión calculada
 */
export const calculateGatewayCommission = (
  gateway: PaymentGateway,
  amount: number,
  transactionDate?: string
): number => {
  try {
    // Si hay períodos configurados, buscar el aplicable
    if (gateway.commission_periods && gateway.commission_periods.length > 0) {
      const today = transactionDate || new Date().toISOString().split('T')[0];
      const applicablePeriod = gateway.commission_periods.find((period: any) => 
        period.start_date <= today && period.end_date >= today
      );
      
      if (applicablePeriod) {
        const percentageCommission = amount * (applicablePeriod.percentage || 0) / 100;
        const fixedCommission = applicablePeriod.fixed || 0;
        return percentageCommission + fixedCommission;
      }
    }
    
    // Usar comisión estándar
    const percentageCommission = amount * (gateway.commission_percentage || 0) / 100;
    const fixedCommission = gateway.commission_fixed || 0;
    return percentageCommission + fixedCommission;
  } catch (error) {
    console.error('[GatewayHelper] Error calculating commission:', error);
    return 0;
  }
};
