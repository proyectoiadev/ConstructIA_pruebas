// ConstructIA - Recurring Receipts Service
// Handles automatic monthly receipt generation for active subscriptions

import { supabaseServiceClient, logAuditoria, DEV_ADMIN_USER_ID } from './supabase-real';
import { ReceiptService, ReceiptData } from './receipt-service';

interface SubscriptionPlanPricing {
  [key: string]: {
    monthly_price: number;
    base_amount: number;
    tax_rate: number;
    features: string[];
  };
}

export class RecurringReceiptsService {
  private static readonly SUBSCRIPTION_PLANS: SubscriptionPlanPricing = {
    'basic': {
      monthly_price: 89,
      base_amount: 73.55,  // 89 / 1.21
      tax_rate: 21,
      features: ['1GB almacenamiento', 'IA básica', '1 integración CAE']
    },
    'professional': {
      monthly_price: 169,
      base_amount: 139.67,  // 169 / 1.21
      tax_rate: 21,
      features: ['3GB almacenamiento', 'IA avanzada', '3 integraciones CAE', 'API REST']
    },
    'enterprise': {
      monthly_price: 299,
      base_amount: 247.11,  // 299 / 1.21
      tax_rate: 21,
      features: ['5GB almacenamiento', 'Documentos ilimitados', 'IA personalizada', 'Gestor de cuenta', 'Soporte 24/7']
    },
    'asesorias': {
      monthly_price: 399,
      base_amount: 329.75,  // 399 / 1.21
      tax_rate: 21,
      features: ['10GB almacenamiento', 'Hasta 20 empresas', 'IA multi-empresa', 'Panel consolidado', 'Soporte premium 24/7']
    },
    'custom': {
      monthly_price: 0, // Set manually per client
      base_amount: 0,
      tax_rate: 21,
      features: ['Personalizado según necesidades']
    }
  };

  /**
   * Generate monthly receipts for all active subscriptions
   * Should be called on the 1st of each month via cron job or manual trigger
   */
  static async generateMonthlyReceipts(): Promise<{
    success: number;
    failed: number;
    skipped: number;
    details: any[];
  }> {
    try {
      console.log('📅 [RecurringReceipts] Starting monthly receipt generation...');
      console.log(`   Date: ${new Date().toISOString()}`);

      const results = {
        success: 0,
        failed: 0,
        skipped: 0,
        details: [] as any[]
      };

      // Get all active clients with active subscriptions
      const { data: activeClients, error: clientsError } = await supabaseServiceClient
        .from('clients')
        .select('*')
        .eq('subscription_status', 'active')
        .neq('subscription_plan', 'trial')
        .order('company_name');

      if (clientsError) {
        console.error('❌ [RecurringReceipts] Error fetching active clients:', clientsError);
        throw new Error(`Failed to fetch active clients: ${clientsError.message}`);
      }

      if (!activeClients || activeClients.length === 0) {
        console.log('ℹ️ [RecurringReceipts] No active subscriptions found');
        return results;
      }

      console.log(`📋 [RecurringReceipts] Found ${activeClients.length} active subscriptions`);

      // Process each client
      for (const client of activeClients) {
        try {
          console.log(`   Processing: ${client.company_name} (${client.subscription_plan})`);

          // Check if receipt already generated this month
          const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
          const { data: existingReceipts, error: checkError } = await supabaseServiceClient
            .from('receipts')
            .select('id, receipt_number')
            .eq('client_id', client.id)
            .gte('created_at', `${currentMonth}-01`)
            .lt('created_at', `${currentMonth}-31`);

          if (checkError) {
            console.warn(`   ⚠️ Error checking existing receipts for ${client.company_name}:`, checkError);
          }

          if (existingReceipts && existingReceipts.length > 0) {
            console.log(`   ⏭️ Receipt already exists for this month: ${existingReceipts[0].receipt_number}`);
            results.skipped++;
            results.details.push({
              client: client.company_name,
              status: 'skipped',
              reason: 'Receipt already exists for current month',
              existing_receipt: existingReceipts[0].receipt_number
            });
            continue;
          }

          // Get pricing for subscription plan
          const planPricing = this.SUBSCRIPTION_PLANS[client.subscription_plan.toLowerCase()] || 
                              this.SUBSCRIPTION_PLANS['professional'];

          const monthlyPrice = planPricing.monthly_price;
          const baseAmount = planPricing.base_amount;
          const taxAmount = monthlyPrice - baseAmount;

          // Create receipt data
          const receiptData: ReceiptData = {
            client_id: client.id,
            client_name: client.contact_name,
            client_email: client.email,
            client_company_name: client.company_name,
            client_tax_id: client.address || 'N/A', // Should be from empresas table
            client_address: client.address,
            amount: monthlyPrice,
            base_amount: baseAmount,
            tax_amount: taxAmount,
            tax_rate: planPricing.tax_rate,
            currency: 'EUR',
            payment_method: 'Domiciliación bancaria',
            gateway_name: 'Recurrente',
            description: `Suscripción mensual ${client.subscription_plan} - ${new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`,
            subscription_plan: client.subscription_plan,
            transaction_id: `REC-${Date.now()}-${client.id.substring(0, 8)}`,
            status: 'pending',
            invoice_items: [{
              description: `Plan ${client.subscription_plan} - Suscripción mensual`,
              quantity: 1,
              unit_price: baseAmount,
              total: baseAmount
            }, {
              description: `IVA (${planPricing.tax_rate}%)`,
              quantity: 1,
              unit_price: taxAmount,
              total: taxAmount
            }]
          };

          // Generate receipt
          const receiptNumber = await ReceiptService.createReceipt(receiptData);
          
          // Update client's last_receipt_number
          await supabaseServiceClient
            .from('clients')
            .update({ 
              last_receipt_number: receiptNumber,
              updated_at: new Date().toISOString()
            })
            .eq('id', client.id);

          // Log audit event
          await logAuditoria(
            client.tenant_id || 'system',
            DEV_ADMIN_USER_ID,
            'receipt.auto_generated',
            'recibo',
            receiptNumber,
            {
              client_company: client.company_name,
              subscription_plan: client.subscription_plan,
              amount: monthlyPrice,
              status: 'pending',
              generation_type: 'automatic_monthly'
            },
            '127.0.0.1',
            'recurring-receipts-service',
            'success'
          );

          console.log(`   ✅ Receipt created: ${receiptNumber}`);
          results.success++;
          results.details.push({
            client: client.company_name,
            status: 'success',
            receipt_number: receiptNumber,
            amount: monthlyPrice
          });

        } catch (clientError) {
          console.error(`   ❌ Failed to generate receipt for ${client.company_name}:`, clientError);
          results.failed++;
          results.details.push({
            client: client.company_name,
            status: 'failed',
            error: clientError instanceof Error ? clientError.message : 'Unknown error'
          });

          // Log failure to audit
          try {
            await logAuditoria(
              client.tenant_id || 'system',
              DEV_ADMIN_USER_ID,
              'receipt.auto_generation_failed',
              'recibo',
              client.id,
              {
                client_company: client.company_name,
                error: clientError instanceof Error ? clientError.message : 'Unknown error',
                timestamp: new Date().toISOString()
              },
              '127.0.0.1',
              'recurring-receipts-service',
              'error'
            );
          } catch (auditError) {
            console.warn('   ⚠️ Could not log failure to audit:', auditError);
          }
        }
      }

      console.log('📊 [RecurringReceipts] Monthly generation complete:');
      console.log(`   ✅ Success: ${results.success}`);
      console.log(`   ❌ Failed: ${results.failed}`);
      console.log(`   ⏭️ Skipped: ${results.skipped}`);

      return results;

    } catch (error) {
      console.error('❌ [RecurringReceipts] Fatal error during monthly generation:', error);
      throw error;
    }
  }

  /**
   * Generate receipt for a specific client (manual trigger)
   */
  static async generateReceiptForClient(clientId: string, customAmount?: number): Promise<string> {
    try {
      console.log(`📄 [RecurringReceipts] Generating manual receipt for client: ${clientId}`);

      // Get client data
      const { data: client, error: clientError } = await supabaseServiceClient
        .from('clients')
        .select('*')
        .eq('id', clientId)
        .single();

      if (clientError || !client) {
        throw new Error(`Client not found: ${clientError?.message || 'Unknown error'}`);
      }

      // Get pricing
      const planPricing = this.SUBSCRIPTION_PLANS[client.subscription_plan.toLowerCase()] || 
                          this.SUBSCRIPTION_PLANS['professional'];

      const monthlyPrice = customAmount || planPricing.monthly_price;
      const baseAmount = monthlyPrice / (1 + planPricing.tax_rate / 100);
      const taxAmount = monthlyPrice - baseAmount;

      // Create receipt
      const receiptData: ReceiptData = {
        client_id: client.id,
        client_name: client.contact_name,
        client_email: client.email,
        client_company_name: client.company_name,
        client_tax_id: client.address || 'N/A',
        client_address: client.address,
        amount: monthlyPrice,
        base_amount: baseAmount,
        tax_amount: taxAmount,
        tax_rate: planPricing.tax_rate,
        currency: 'EUR',
        payment_method: 'Manual',
        gateway_name: 'Manual',
        description: `Factura manual - ${new Date().toLocaleDateString('es-ES')}`,
        subscription_plan: client.subscription_plan,
        transaction_id: `MAN-${Date.now()}-${client.id.substring(0, 8)}`,
        status: 'pending',
        invoice_items: [{
          description: `Facturación manual - ${client.subscription_plan}`,
          quantity: 1,
          unit_price: baseAmount,
          total: baseAmount
        }]
      };

      const receiptNumber = await ReceiptService.createReceipt(receiptData);

      // Update client
      await supabaseServiceClient
        .from('clients')
        .update({ 
          last_receipt_number: receiptNumber,
          updated_at: new Date().toISOString()
        })
        .eq('id', client.id);

      // Log audit
      await logAuditoria(
        client.tenant_id || 'system',
        DEV_ADMIN_USER_ID,
        'receipt.manual_generated',
        'recibo',
        receiptNumber,
        {
          client_company: client.company_name,
          amount: monthlyPrice,
          custom_amount: !!customAmount,
          generation_type: 'manual'
        },
        '127.0.0.1',
        'recurring-receipts-service',
        'success'
      );

      console.log(`✅ [RecurringReceipts] Manual receipt created: ${receiptNumber}`);
      return receiptNumber;

    } catch (error) {
      console.error('❌ [RecurringReceipts] Error generating manual receipt:', error);
      throw error;
    }
  }

  /**
   * Get statistics about receipt generation
   */
  static async getGenerationStats(monthsBack: number = 3): Promise<any> {
    try {
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - monthsBack);

      const { data: receipts, error } = await supabaseServiceClient
        .from('receipts')
        .select('*')
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching receipt stats:', error);
        return null;
      }

      const stats = {
        total: receipts?.length || 0,
        pending: receipts?.filter(r => r.status === 'pending').length || 0,
        paid: receipts?.filter(r => r.status === 'paid').length || 0,
        failed: receipts?.filter(r => r.status === 'failed').length || 0,
        total_amount: receipts?.reduce((sum, r) => sum + (r.amount || 0), 0) || 0,
        by_month: {} as any
      };

      // Group by month
      receipts?.forEach(receipt => {
        const month = new Date(receipt.created_at).toISOString().slice(0, 7);
        if (!stats.by_month[month]) {
          stats.by_month[month] = {
            count: 0,
            amount: 0,
            pending: 0,
            paid: 0
          };
        }
        stats.by_month[month].count++;
        stats.by_month[month].amount += receipt.amount || 0;
        if (receipt.status === 'pending') stats.by_month[month].pending++;
        if (receipt.status === 'paid') stats.by_month[month].paid++;
      });

      return stats;

    } catch (error) {
      console.error('Error calculating stats:', error);
      return null;
    }
  }
}
