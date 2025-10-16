#!/usr/bin/env node
// Quick script to create system@constructia.com SuperAdmin
// Run this when Supabase Auth is available

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const email = 'system@constructia.com';
const password = 'SuperAdmin321';
const DEV_TENANT_ID = '00000000-0000-0000-0000-000000000001';

async function quickCreate() {
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  );

  console.log('🔐 Creating SuperAdmin:', email);
  
  // Create in auth
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });

  if (error && !error.message.includes('already')) {
    throw error;
  }

  const userId = data?.user?.id || (await supabase.from('users').select('id').eq('email', email).single()).data?.id;

  // Create profile
  await supabase.from('users').upsert({
    id: userId,
    tenant_id: DEV_TENANT_ID,
    email,
    name: 'System Administrator',
    role: 'SuperAdmin',
    active: true
  });

  console.log('✅ Done!');
  console.log('   Email:', email);
  console.log('   Password:', password);
}

quickCreate().catch(console.error);
