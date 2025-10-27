// ConstructIA - Storage Tokens Service
// Handles storage token purchases and storage limit enforcement

import { supabaseServiceClient, logAuditoria } from './supabase-real';
import { ReceiptService, ReceiptData } from './receipt-service';

export interface StoragePlan {
  name: string;
  monthly_price: number;
  storage_limit_gb: number;
  storage_limit_bytes: number;
}

export interface StorageToken {
  id: string;
  size_gb: number;
  price: number;
  name: string;
}

export class StorageTokensService {
  // Storage plans with strict limits
  static readonly STORAGE_PLANS: { [key: string]: StoragePlan } = {
    'basic': {
      name: 'Básico',
      monthly_price: 89,
      storage_limit_gb: 1,
      storage_limit_bytes: 1 * 1024 * 1024 * 1024 // 1GB
    },
    'professional': {
      name: 'Profesional',
      monthly_price: 169,
      storage_limit_gb: 3,
      storage_limit_bytes: 3 * 1024 * 1024 * 1024 // 3GB
    },
    'enterprise': {
      name: 'Empresarial',
      monthly_price: 299,
      storage_limit_gb: 5,
      storage_limit_bytes: 5 * 1024 * 1024 * 1024 // 5GB
    },
    'asesorias': {
      name: 'Asesorías',
      monthly_price: 399,
      storage_limit_gb: 10,
      storage_limit_bytes: 10 * 1024 * 1024 * 1024 // 10GB
    }
  };

  // Available storage tokens
  static readonly STORAGE_TOKENS: StorageToken[] = [
    {
      id: 'token_3gb',
      size_gb: 3,
      price: 29,
      name: 'Token 3GB'
    },
    {
      id: 'token_8gb',
      size_gb: 8,
      price: 39,
      name: 'Token 8GB'
    }
  ];

  /**
   * Get current storage usage and limit for a client
   * @param userIdOrClientId - Can be either user.id (from auth) or client.id
   * @param tenantId - Tenant ID for the client
   */
  static async getClientStorageInfo(userIdOrClientId: string, tenantId: string): Promise<{
    used: number;
    limit: number;
    available: number;
    percentage: number;
    plan: string;
    tokens_purchased: number;
  }> {
    try {
      console.log(`📊 [StorageTokens] Getting storage info for user/client ${userIdOrClientId}`);
      
      // Try to find client by user_id first (most common case)
      let client = null;
      let clientError = null;
      
      // Method 1: Search by user_id (auth user id)
      const { data: clientByUserId, error: error1 } = await supabaseServiceClient
        .from('clients')
        .select('id, subscription_plan, storage_limit')
        .eq('user_id', userIdOrClientId)
        .maybeSingle();

      if (clientByUserId) {
        client = clientByUserId;
        console.log(`✅ [StorageTokens] Client found by user_id: ${client.id}`);
      } else {
        // Method 2: Search by client id directly
        const { data: clientById, error: error2 } = await supabaseServiceClient
          .from('clients')
          .select('id, subscription_plan, storage_limit')
          .eq('id', userIdOrClientId)
          .maybeSingle();

        if (clientById) {
          client = clientById;
          console.log(`✅ [StorageTokens] Client found by id: ${client.id}`);
        } else {
          clientError = error1 || error2;
        }
      }

      if (clientError) {
        console.error('❌ [StorageTokens] Error fetching client:', clientError);
        throw new Error(`Database error: ${clientError.message}`);
      }

      if (!client) {
        console.error('❌ [StorageTokens] Client not found with user_id or id:', userIdOrClientId);
        throw new Error('Cliente no encontrado. Asegúrese de tener una cuenta activa.');
      }

      console.log(`✅ [StorageTokens] Client found: ${client.subscription_plan}, limit: ${client.storage_limit}`);

      // Get actual storage used from documents
      const { data: documents, error: docsError } = await supabaseServiceClient
        .from('documentos')
        .select('size_bytes')
        .eq('tenant_id', tenantId);

      if (docsError) {
        console.warn('⚠️ [StorageTokens] Error fetching documents, assuming 0:', docsError);
      }

      const usedBytes = (documents || []).reduce((sum, doc) => sum + (doc.size_bytes || 0), 0);
      console.log(`📊 [StorageTokens] Documents storage used: ${usedBytes} bytes`);

      // Calculate limit (base plan + purchased tokens)
      const basePlan = this.STORAGE_PLANS[client.subscription_plan.toLowerCase()] || this.STORAGE_PLANS['professional'];
      const baseLimit = basePlan.storage_limit_bytes;

      // Try to get purchased tokens (may fail if table doesn't exist yet)
      let tokensGB = 0;
      try {
        const { data: tokensPurchased, error: tokensError } = await supabaseServiceClient
          .from('storage_token_purchases')
          .select('token_size_gb')
          .eq('client_id', clientId)
          .eq('status', 'active');

        if (tokensError) {
          console.warn('⚠️ [StorageTokens] Table storage_token_purchases might not exist yet:', tokensError);
        } else {
          tokensGB = (tokensPurchased || []).reduce((sum, token) => sum + (token.token_size_gb || 0), 0);
          console.log(`📊 [StorageTokens] Tokens purchased: ${tokensGB}GB`);
        }
      } catch (tokenError) {
        console.warn('⚠️ [StorageTokens] Could not check tokens (table may not exist):', tokenError);
      }

      const tokensBytes = tokensGB * 1024 * 1024 * 1024;

      const totalLimit = baseLimit + tokensBytes;
      const available = totalLimit - usedBytes;
      const percentage = totalLimit > 0 ? (usedBytes / totalLimit) * 100 : 0;

      console.log(`✅ [StorageTokens] Storage info calculated:`, {
        used: usedBytes,
        limit: totalLimit,
        available,
        percentage: percentage.toFixed(2) + '%',
        tokens_gb: tokensGB
      });

      return {
        used: usedBytes,
        limit: totalLimit,
        available,
        percentage,
        plan: client.subscription_plan,
        tokens_purchased: tokensGB
      };
    } catch (error) {
      console.error('❌ [StorageTokens] Error in getClientStorageInfo:', error);
      throw error;
    }
  }

  /**
   * Check if client can upload a file without exceeding storage limit
   */
  static async canUploadFile(clientId: string, tenantId: string, fileSize: number): Promise<{
    allowed: boolean;
    reason?: string;
    storageInfo?: any;
  }> {
    try {
      const storageInfo = await this.getClientStorageInfo(clientId, tenantId);

      if (storageInfo.available >= fileSize) {
        return { allowed: true, storageInfo };
      }

      const needsGB = Math.ceil((fileSize - storageInfo.available) / (1024 * 1024 * 1024));
      
      return {
        allowed: false,
        reason: `Almacenamiento insuficiente. Necesitas ${needsGB}GB adicionales. Considera comprar tokens de almacenamiento.`,
        storageInfo
      };
    } catch (error) {
      console.error('Error checking storage:', error);
      return {
        allowed: false,
        reason: 'Error verificando almacenamiento disponible'
      };
    }
  }

  /**
   * Purchase storage token
   */
  static async purchaseStorageToken(
    clientId: string,
    tenantId: string,
    tokenId: string,
    paymentMethod: 'stripe' | 'sepa' | 'other',
    paymentDetails?: any
  ): Promise<{
    success: boolean;
    purchase_id?: string;
    receipt_number?: string;
    error?: string;
  }> {
    try {
      console.log(`💾 [StorageTokens] Processing token purchase for client ${clientId}`);

      // Get token details
      const token = this.STORAGE_TOKENS.find(t => t.id === tokenId);
      if (!token) {
        return { success: false, error: 'Token inválido' };
      }

      // Get client details - search by user_id first, then by id
      let client = null;
      
      // Method 1: Try by user_id (most common case when called from user context)
      const { data: clientByUserId } = await supabaseServiceClient
        .from('clients')
        .select('*')
        .eq('user_id', clientId)
        .maybeSingle();

      if (clientByUserId) {
        client = clientByUserId;
        console.log(`✅ [StorageTokens] Client found by user_id: ${client.id}`);
      } else {
        // Method 2: Try by client id directly
        const { data: clientById } = await supabaseServiceClient
          .from('clients')
          .select('*')
          .eq('id', clientId)
          .maybeSingle();

        if (clientById) {
          client = clientById;
          console.log(`✅ [StorageTokens] Client found by id: ${client.id}`);
        }
      }

      if (!client) {
        console.error('❌ [StorageTokens] Client not found with user_id or id:', clientId);
        return { 
          success: false, 
          error: 'Cliente no encontrado. Asegúrese de tener una cuenta de cliente registrada.' 
        };
      }

      // Verify client has active subscription
      if (client.subscription_status !== 'active') {
        console.warn(`⚠️ [StorageTokens] Client ${client.company_name} has inactive subscription: ${client.subscription_status}`);
        return { 
          success: false, 
          error: 'Solo clientes con suscripción activa pueden comprar tokens. Por favor, active su suscripción primero.' 
        };
      }

      console.log(`✅ [StorageTokens] Client verified: ${client.company_name}, status: ${client.subscription_status}`);

      // Create purchase record
      const { data: purchase, error: purchaseError } = await supabaseServiceClient
        .from('storage_token_purchases')
        .insert({
          client_id: client.id,              // Use actual client.id
          tenant_id: tenantId,
          token_id: tokenId,
          token_size_gb: token.size_gb,
          price_paid: token.price,
          payment_method: paymentMethod,
          status: 'active',
          purchase_date: new Date().toISOString(),
          payment_details: paymentDetails
        })
        .select()
        .single();

      if (purchaseError) {
        console.error('❌ [StorageTokens] Error creating purchase:', purchaseError);
        
        // Check if error is due to missing table
        if (purchaseError.message.includes('relation') && purchaseError.message.includes('does not exist')) {
          return { 
            success: false, 
            error: 'La tabla de tokens no existe aún. Por favor, ejecuta el script SQL: create-storage-tokens-table.sql en Supabase Dashboard > SQL Editor' 
          };
        }
        
        return { 
          success: false, 
          error: `Error en la compra: ${purchaseError.message}. Por favor, contacte al administrador.` 
        };
      }

      if (!purchase) {
        console.error('❌ [StorageTokens] No purchase data returned');
        return { 
          success: false, 
          error: 'No se pudo crear el registro de compra. Verifica que la tabla storage_token_purchases existe en la base de datos.' 
        };
      }

      console.log(`✅ [StorageTokens] Token purchase created: ${purchase.id}`);

      console.log(`✅ [StorageTokens] Token purchase created: ${purchase.id}`);

      // Generate receipt
      const baseAmount = token.price / 1.21; // Remove 21% VAT
      const taxAmount = token.price - baseAmount;

      const receiptData: ReceiptData = {
        client_id: client.id,              // Use actual client.id
        client_name: client.contact_name,
        client_email: client.email,
        client_company_name: client.company_name,
        client_tax_id: client.address || 'N/A',
        client_address: client.address,
        amount: token.price,
        base_amount: baseAmount,
        tax_amount: taxAmount,
        tax_rate: 21,
        currency: 'EUR',
        payment_method: paymentMethod === 'sepa' ? 'Domiciliación SEPA' : paymentMethod === 'stripe' ? 'Tarjeta' : 'Otro',
        gateway_name: 'Compra de Token',
        description: `Compra de ${token.name} - ${token.size_gb}GB almacenamiento adicional`,
        subscription_plan: `Token Storage ${token.size_gb}GB`,
        transaction_id: `TOKEN-${Date.now()}-${purchase.id.substring(0, 8)}`,
        status: 'paid',
        invoice_items: [{
          description: `${token.name} - ${token.size_gb}GB almacenamiento`,
          quantity: 1,
          unit_price: baseAmount,
          total: baseAmount
        }, {
          description: 'IVA (21%)',
          quantity: 1,
          unit_price: taxAmount,
          total: taxAmount
        }]
      };

      const receiptNumber = await ReceiptService.createReceipt(receiptData);
      console.log(`✅ [StorageTokens] Receipt created: ${receiptNumber}`);

      // Update client storage_limit
      const newLimit = client.storage_limit + (token.size_gb * 1024 * 1024 * 1024);
      await supabaseServiceClient
        .from('clients')
        .update({ 
          storage_limit: newLimit,
          updated_at: new Date().toISOString()
        })
        .eq('id', client.id);              // Use actual client.id

      console.log(`✅ [StorageTokens] Client storage limit updated: ${newLimit} bytes (${token.size_gb}GB added)`);

      // Audit log
      await logAuditoria(
        tenantId,
        client.user_id || client.id,      // Use user_id for audit
        'storage_token.purchased',
        'token',
        purchase.id,
        {
          token_name: token.name,
          size_gb: token.size_gb,
          price: token.price,
          payment_method: paymentMethod,
          receipt_number: receiptNumber,
          new_storage_limit: newLimit
        },
        '127.0.0.1',
        'StorageTokensService',
        'success'
      );

      return {
        success: true,
        purchase_id: purchase.id,
        receipt_number: receiptNumber
      };

    } catch (error) {
      console.error('❌ [StorageTokens] Error purchasing token:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido'
      };
    }
  }

  /**
   * Update client storage limit based on subscription plan (strict enforcement)
   */
  static async enforceStorageLimit(clientId: string): Promise<boolean> {
    try {
      const { data: client } = await supabaseServiceClient
        .from('clients')
        .select('subscription_plan')
        .eq('id', clientId)
        .single();

      if (!client) return false;

      const plan = this.STORAGE_PLANS[client.subscription_plan.toLowerCase()];
      if (!plan) return false;

      // Get purchased tokens
      const { data: tokens } = await supabaseServiceClient
        .from('storage_token_purchases')
        .select('token_size_gb')
        .eq('client_id', clientId)
        .eq('status', 'active');

      const tokensGB = (tokens || []).reduce((sum, t) => sum + t.token_size_gb, 0);
      const totalLimit = plan.storage_limit_bytes + (tokensGB * 1024 * 1024 * 1024);

      // Update client storage_limit
      await supabaseServiceClient
        .from('clients')
        .update({ storage_limit: totalLimit })
        .eq('id', clientId);

      console.log(`✅ [StorageTokens] Storage limit enforced for ${client.subscription_plan}: ${totalLimit} bytes`);
      return true;

    } catch (error) {
      console.error('Error enforcing storage limit:', error);
      return false;
    }
  }
}
