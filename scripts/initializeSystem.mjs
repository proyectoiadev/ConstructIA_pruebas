// Script to initialize ConstructIA system with admin user and test data
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function initializeSystem() {
  try {
    console.log('🚀 Initializing ConstructIA system...\n');

    // STEP 1: Create admin user in auth.users
    console.log('1️⃣ Creating admin user in Supabase Auth...');
    
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email: 'admin@constructia.com',
      password: 'superadmin123',
      email_confirm: true,
      user_metadata: {
        name: 'SuperAdmin',
        role: 'SuperAdmin'
      }
    });

    if (authError) {
      if (authError.message.includes('already exists') || authError.message.includes('User already registered')) {
        console.log('   ℹ️ Admin user already exists in auth, continuing...');
      } else {
        console.error('   ❌ Error creating auth user:', authError.message);
      }
    } else {
      console.log('   ✅ Admin user created in auth:', authUser.user.id);
    }

    // STEP 2: Get or use existing admin user ID
    let adminAuthUserId = null;
    
    if (authUser && authUser.user) {
      adminAuthUserId = authUser.user.id;
      console.log('   ✅ Using newly created user ID:', adminAuthUserId);
    } else {
      // User already exists, try to get from users table
      console.log('   ℹ️ User already exists, fetching from database...');
      const { data: existingUsers } = await supabase
        .from('users')
        .select('id, email')
        .eq('email', 'admin@constructia.com')
        .eq('role', 'SuperAdmin')
        .limit(1);
      
      if (existingUsers && existingUsers.length > 0) {
        adminAuthUserId = existingUsers[0].id;
        console.log('   ✅ Found existing admin user ID:', adminAuthUserId);
      } else {
        console.error('   ❌ Could not find admin user');
        throw new Error('Admin user not found');
      }
    }

    // STEP 3: Ensure DEV_TENANT exists
    console.log('\n2️⃣ Creating dev tenant...');
    const DEV_TENANT_ID = '00000000-0000-0000-0000-000000000001';
    
    const { error: tenantError } = await supabase
      .from('tenants')
      .upsert({
        id: DEV_TENANT_ID,
        name: 'Sistema ConstructIA',
        status: 'active',
        created_at: new Date().toISOString()
      });

    if (tenantError) {
      console.log('   ℹ️ Tenant might already exist:', tenantError.message);
    } else {
      console.log('   ✅ Dev tenant created/updated');
    }

    // STEP 4: Create or update admin user profile
    console.log('\n3️⃣ Creating admin user profile...');
    
    const { error: profileError } = await supabase
      .from('users')
      .upsert({
        id: adminAuthUser.id,
        tenant_id: DEV_TENANT_ID,
        email: 'admin@constructia.com',
        name: 'SuperAdmin',
        role: 'SuperAdmin',
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

    if (profileError) {
      console.error('   ❌ Error creating user profile:', profileError.message);
    } else {
      console.log('   ✅ Admin profile created/updated');
    }

    // STEP 5: Verify receipts exist
    console.log('\n4️⃣ Verifying receipts...');
    const { data: receipts, error: receiptsError } = await supabase
      .from('receipts')
      .select('count');

    if (receiptsError) {
      console.error('   ❌ Error checking receipts:', receiptsError.message);
    } else {
      console.log(`   ✅ Found ${receipts[0].count} receipts in database`);
    }

    // STEP 6: Verify clients
    console.log('\n5️⃣ Verifying clients...');
    const { data: clients, error: clientsError } = await supabase
      .from('clients')
      .select('id, company_name, email, subscription_status');

    if (clientsError) {
      console.error('   ❌ Error checking clients:', clientsError.message);
    } else {
      console.log(`   ✅ Found ${clients.length} clients`);
      clients.forEach(c => {
        console.log(`      - ${c.company_name} (${c.email}) - ${c.subscription_status}`);
      });
    }

    console.log('\n✅ System initialized successfully!');
    console.log('\n📋 Admin credentials:');
    console.log('   Email: admin@constructia.com');
    console.log('   Password: superadmin123');
    console.log('\n🌐 Access the application and login with these credentials.');

  } catch (error) {
    console.error('\n❌ Fatal error during initialization:', error);
    process.exit(1);
  }
}

initializeSystem()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
