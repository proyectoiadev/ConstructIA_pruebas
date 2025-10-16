// Script to create new SuperAdmin user for ConstructIA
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

async function createSuperAdmin() {
  try {
    console.log('🚀 Creating new SuperAdmin user...\n');

    const email = 'system@constructia.com';
    const password = 'SuperAdmin321';
    const DEV_TENANT_ID = '00000000-0000-0000-0000-000000000001';

    // STEP 1: Create user in Supabase Auth
    console.log('1️⃣ Creating user in Supabase Auth...');
    console.log('   Email:', email);
    
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: {
        name: 'System Administrator',
        role: 'SuperAdmin'
      }
    });

    let userId;

    if (authError) {
      if (authError.message.includes('already exists') || authError.message.includes('User already registered')) {
        console.log('   ℹ️ User already exists in auth, fetching ID...');
        
        // Get existing user from users table
        const { data: existingUsers } = await supabase
          .from('users')
          .select('id, email')
          .eq('email', email)
          .limit(1);
        
        if (existingUsers && existingUsers.length > 0) {
          userId = existingUsers[0].id;
          console.log('   ✅ Found existing user ID:', userId);
          
          // Update password for existing user
          console.log('   🔄 Updating password...');
          const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
            password: password
          });
          
          if (updateError) {
            console.log('   ⚠️ Could not update password:', updateError.message);
          } else {
            console.log('   ✅ Password updated successfully');
          }
        } else {
          throw new Error('User exists in auth but not found in users table');
        }
      } else {
        throw new Error(`Auth error: ${authError.message}`);
      }
    } else {
      userId = authUser.user.id;
      console.log('   ✅ User created in Supabase Auth');
      console.log('   User ID:', userId);
    }

    // STEP 2: Ensure DEV_TENANT exists
    console.log('\n2️⃣ Verifying dev tenant...');
    
    const { error: tenantError } = await supabase
      .from('tenants')
      .upsert({
        id: DEV_TENANT_ID,
        name: 'Sistema ConstructIA',
        status: 'active',
        created_at: new Date().toISOString()
      });

    if (tenantError) {
      console.log('   ℹ️ Tenant exists:', tenantError.message);
    } else {
      console.log('   ✅ Dev tenant verified/created');
    }

    // STEP 3: Create user profile with SuperAdmin role
    console.log('\n3️⃣ Creating SuperAdmin profile...');
    
    const { data: userProfile, error: profileError } = await supabase
      .from('users')
      .upsert({
        id: userId,
        tenant_id: DEV_TENANT_ID,
        email: email,
        name: 'System Administrator',
        role: 'SuperAdmin',
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (profileError) {
      throw new Error(`Profile error: ${profileError.message}`);
    }

    console.log('   ✅ SuperAdmin profile created/updated');
    console.log('   Profile:', {
      id: userProfile.id,
      email: userProfile.email,
      role: userProfile.role,
      tenant_id: userProfile.tenant_id
    });

    // STEP 4: Verify the user can be authenticated
    console.log('\n4️⃣ Verifying authentication...');
    
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (signInError) {
      console.error('   ❌ Authentication test failed:', signInError.message);
    } else {
      console.log('   ✅ Authentication test successful');
      
      // Sign out immediately
      await supabase.auth.signOut();
    }

    console.log('\n✅ SuperAdmin user created successfully!\n');
    console.log('═══════════════════════════════════════');
    console.log('📋 NEW SUPERADMIN CREDENTIALS');
    console.log('═══════════════════════════════════════');
    console.log('Email:    system@constructia.com');
    console.log('Password: SuperAdmin321');
    console.log('Role:     SuperAdmin');
    console.log('Tenant:   Sistema ConstructIA');
    console.log('═══════════════════════════════════════\n');
    console.log('🌐 You can now login with these credentials');
    console.log('🔐 This user has full administrative access to the platform\n');

  } catch (error) {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  }
}

createSuperAdmin()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
