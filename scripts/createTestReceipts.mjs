// Script para crear recibos de prueba en ConstructIA
// Este script crea recibos realistas para testing

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function createTestReceipts() {
  try {
    console.log('📄 Creating test receipts...');

    // Get all clients
    const { data: clients, error: clientsError } = await supabase
      .from('clients')
      .select('*');

    if (clientsError) {
      throw new Error(`Error fetching clients: ${clientsError.message}`);
    }

    if (!clients || clients.length === 0) {
      console.log('⚠️ No clients found. Creating test client first...');
      
      // Create a test client
      const { data: testClient, error: testClientError } = await supabase
        .from('clients')
        .insert({
          company_name: 'Construcciones Demo S.L.',
          contact_name: 'Juan Pérez',
          email: 'demo@construcciones.com',
          phone: '+34 600 123 456',
          address: 'Calle Principal 123, 28001 Madrid',
          subscription_plan: 'professional',
          subscription_status: 'active',
          storage_used: 524288000,
          storage_limit: 1073741824,
          documents_processed: 15,
          tokens_available: 1000
        })
        .select()
        .single();

      if (testClientError) {
        throw new Error(`Error creating test client: ${testClientError.message}`);
      }

      clients.push(testClient);
      console.log('✅ Test client created');
    }

    console.log(`📋 Found ${clients.length} clients`);

    const receipts = [];
    const plans = {
      'basic': 29.99,
      'professional': 79.99,
      'enterprise': 199.99,
      'custom': 149.99
    };

    // Create receipts for the last 6 months
    for (let monthOffset = 0; monthOffset < 6; monthOffset++) {
      const receiptDate = new Date();
      receiptDate.setMonth(receiptDate.getMonth() - monthOffset);
      
      for (const client of clients) {
        const planPrice = plans[client.subscription_plan.toLowerCase()] || 79.99;
        const baseAmount = planPrice / 1.21; // Remove 21% VAT
        const taxAmount = planPrice - baseAmount;

        const receipt = {
          client_id: client.id,
          amount: planPrice,
          base_amount: baseAmount,
          tax_amount: taxAmount,
          tax_rate: 21,
          currency: 'EUR',
          payment_method: monthOffset === 0 ? 'Pendiente' : 'Domiciliación Bancaria',
          gateway_name: monthOffset === 0 ? 'Pendiente' : 'Stripe',
          description: `Suscripción ${client.subscription_plan} - ${receiptDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`,
          subscription_plan: client.subscription_plan,
          transaction_id: `REC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          status: monthOffset === 0 ? 'pending' : 'paid',
          payment_date: monthOffset === 0 ? null : receiptDate.toISOString(),
          client_company_name: client.company_name,
          client_tax_id: client.address || 'N/A',
          client_details: {
            name: client.contact_name,
            email: client.email,
            company: client.company_name,
            address: client.address
          },
          company_details: {
            name: 'ConstructIA S.L.',
            address: 'Calle Innovación 123, 28001 Madrid, España',
            tax_id: 'B87654321',
            phone: '+34 91 000 00 00',
            email: 'facturacion@constructia.com'
          },
          invoice_items: [
            {
              description: `Plan ${client.subscription_plan} - Suscripción mensual`,
              quantity: 1,
              unit_price: baseAmount,
              total: baseAmount
            },
            {
              description: 'IVA (21%)',
              quantity: 1,
              unit_price: taxAmount,
              total: taxAmount
            }
          ],
          metadata: {
            created_by: 'test_script',
            source: 'manual_test_data'
          },
          created_at: receiptDate.toISOString(),
          updated_at: receiptDate.toISOString()
        };

        receipts.push(receipt);
      }
    }

    console.log(`📊 Creating ${receipts.length} receipts...`);

    // Insert receipts in batches
    const batchSize = 50;
    for (let i = 0; i < receipts.length; i += batchSize) {
      const batch = receipts.slice(i, i + batchSize);
      
      const { data, error } = await supabase
        .from('receipts')
        .insert(batch)
        .select('receipt_number');

      if (error) {
        console.error(`❌ Error inserting batch ${i / batchSize + 1}:`, error);
        continue;
      }

      console.log(`✅ Batch ${i / batchSize + 1} inserted: ${data.length} receipts`);
    }

    console.log('✅ All test receipts created successfully!');

    // Show summary
    const { data: receiptsSummary, error: summaryError } = await supabase
      .from('receipts')
      .select('status, amount');

    if (!summaryError && receiptsSummary) {
      const total = receiptsSummary.reduce((sum, r) => sum + (r.amount || 0), 0);
      const paid = receiptsSummary.filter(r => r.status === 'paid').length;
      const pending = receiptsSummary.filter(r => r.status === 'pending').length;

      console.log('\n📊 Summary:');
      console.log(`   Total receipts: ${receiptsSummary.length}`);
      console.log(`   Paid: ${paid}`);
      console.log(`   Pending: ${pending}`);
      console.log(`   Total amount: €${total.toFixed(2)}`);
    }

  } catch (error) {
    console.error('❌ Error creating test receipts:', error);
    process.exit(1);
  }
}

createTestReceipts()
  .then(() => {
    console.log('\n✅ Script completed successfully');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
