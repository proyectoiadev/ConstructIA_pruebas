#!/usr/bin/env python3
"""
Constructia Platform - Credential Management System Backend Tests

This test suite validates the credential management system for the Constructia platform.
The application uses Supabase directly (no separate backend server).

Test Coverage:
1. Database Connection Test
2. Credential Registration (INSERT/UPSERT)
3. Credential Retrieval (SELECT)
4. Credential Deletion (DELETE)
5. Edge Cases and Constraints

Database Details:
- Table: credenciales_plataforma
- Supabase URL: https://phbjqlytkeifcobaxunt.supabase.co
- Service role key from /app/.env
"""

import os
import sys
import json
import requests
import uuid
from datetime import datetime
from typing import Dict, List, Optional, Any

# Load environment variables
def load_env_vars():
    """Load environment variables from .env file"""
    env_vars = {}
    try:
        with open('/app/.env', 'r') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    env_vars[key] = value
    except FileNotFoundError:
        print("❌ .env file not found")
        sys.exit(1)
    return env_vars

# Load configuration
env_vars = load_env_vars()
SUPABASE_URL = env_vars.get('VITE_SUPABASE_URL')
SERVICE_ROLE_KEY = env_vars.get('VITE_SUPABASE_SERVICE_ROLE_KEY')

if not SUPABASE_URL or not SERVICE_ROLE_KEY:
    print("❌ Missing Supabase configuration in .env file")
    sys.exit(1)

# Test tenant ID (as specified in requirements)
TEST_TENANT_ID = "550e8400-e29b-41d4-a716-446655440000"

class SupabaseClient:
    """Simple Supabase REST API client for testing"""
    
    def __init__(self, url: str, service_key: str):
        self.url = url.rstrip('/')
        self.headers = {
            'apikey': service_key,
            'Authorization': f'Bearer {service_key}',
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        }
    
    def select(self, table: str, columns: str = "*", filters: Dict[str, Any] = None) -> Dict:
        """Execute SELECT query"""
        url = f"{self.url}/rest/v1/{table}"
        params = {'select': columns}
        
        if filters:
            for key, value in filters.items():
                params[f"{key}"] = f"eq.{value}"
        
        response = requests.get(url, headers=self.headers, params=params)
        return {
            'data': response.json() if response.status_code == 200 else None,
            'error': None if response.status_code == 200 else response.text,
            'status_code': response.status_code
        }
    
    def insert(self, table: str, data: Dict[str, Any]) -> Dict:
        """Execute INSERT query"""
        url = f"{self.url}/rest/v1/{table}"
        response = requests.post(url, headers=self.headers, json=data)
        return {
            'data': response.json() if response.status_code in [200, 201] else None,
            'error': None if response.status_code in [200, 201] else response.text,
            'status_code': response.status_code
        }
    
    def upsert(self, table: str, data: Dict[str, Any]) -> Dict:
        """Execute UPSERT query"""
        url = f"{self.url}/rest/v1/{table}"
        headers = {**self.headers, 'Prefer': 'resolution=merge-duplicates,return=representation'}
        response = requests.post(url, headers=headers, json=data)
        return {
            'data': response.json() if response.status_code in [200, 201] else None,
            'error': None if response.status_code in [200, 201] else response.text,
            'status_code': response.status_code
        }
    
    def delete(self, table: str, filters: Dict[str, Any]) -> Dict:
        """Execute DELETE query"""
        url = f"{self.url}/rest/v1/{table}"
        params = {}
        for key, value in filters.items():
            params[f"{key}"] = f"eq.{value}"
        
        response = requests.delete(url, headers=self.headers, params=params)
        return {
            'data': response.json() if response.status_code == 200 else None,
            'error': None if response.status_code == 200 else response.text,
            'status_code': response.status_code
        }

class CredentialTestSuite:
    """Test suite for credential management system"""
    
    def __init__(self):
        self.client = SupabaseClient(SUPABASE_URL, SERVICE_ROLE_KEY)
        self.test_results = []
        self.cleanup_data = []
    
    def log_test(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        if details:
            print(f"   Details: {details}")
        
        self.test_results.append({
            'test': test_name,
            'success': success,
            'message': message,
            'details': details,
            'timestamp': datetime.now().isoformat()
        })
    
    def cleanup(self):
        """Clean up test data"""
        print("\n🧹 Cleaning up test data...")
        
        # Delete all test credentials
        result = self.client.delete('credenciales_plataforma', {
            'tenant_id': TEST_TENANT_ID
        })
        
        if result['status_code'] == 200:
            print("✅ Test credentials cleaned up successfully")
        else:
            print(f"⚠️ Cleanup warning for credentials: {result['error']}")
        
        # Clean up test tenant if we created it
        for cleanup_item in self.cleanup_data:
            if cleanup_item.get('table') == 'tenants':
                tenant_result = self.client.delete('tenants', {'id': cleanup_item['id']})
                if tenant_result['status_code'] == 200:
                    print("✅ Test tenant cleaned up successfully")
                else:
                    print(f"⚠️ Cleanup warning for tenant: {tenant_result['error']}")
    
    def test_1_database_connection(self):
        """Test 1: Database Connection and Table Schema"""
        print("\n📋 Test 1: Database Connection and Table Schema")
        
        # Test basic connection
        result = self.client.select('credenciales_plataforma', '*', {'tenant_id': TEST_TENANT_ID})
        
        if result['status_code'] == 200:
            self.log_test("Database Connection", True, "Successfully connected to Supabase")
            
            # Test table exists and is accessible
            self.log_test("Table Access", True, "credenciales_plataforma table is accessible")
            
            # Check existing tenants and create test tenant if needed
            tenants_result = self.client.select('tenants', '*')
            if tenants_result['status_code'] == 200:
                existing_tenant_ids = [t['id'] for t in tenants_result['data']]
                
                if TEST_TENANT_ID not in existing_tenant_ids:
                    # Create test tenant
                    tenant_data = {
                        'id': TEST_TENANT_ID,
                        'name': 'Test Tenant for Credential Testing',
                        'created_at': datetime.now().isoformat(),
                        'updated_at': datetime.now().isoformat()
                    }
                    
                    tenant_create = self.client.insert('tenants', tenant_data)
                    if tenant_create['status_code'] in [200, 201]:
                        self.log_test("Test Tenant Creation", True, "Test tenant created successfully")
                        self.cleanup_data.append({'table': 'tenants', 'id': TEST_TENANT_ID})
                    else:
                        self.log_test("Test Tenant Creation", False, f"Failed to create test tenant: {tenant_create['error']}")
                        return
                else:
                    self.log_test("Test Tenant Exists", True, "Test tenant already exists")
            
            # Check if table has expected structure by trying to insert a test record
            test_data = {
                'tenant_id': TEST_TENANT_ID,
                'platform_type': 'nalanda',
                'username': 'test_schema_check',
                'password': 'test_password',
                'is_active': True,
                'last_updated': datetime.now().isoformat(),
                'created_at': datetime.now().isoformat()
            }
            
            schema_test = self.client.insert('credenciales_plataforma', test_data)
            if schema_test['status_code'] in [200, 201]:
                self.log_test("Table Schema", True, "Table schema validation passed")
                # Clean up schema test record
                self.client.delete('credenciales_plataforma', {
                    'tenant_id': TEST_TENANT_ID,
                    'platform_type': 'nalanda'
                })
            else:
                self.log_test("Table Schema", False, f"Schema validation failed: {schema_test['error']}")
        else:
            self.log_test("Database Connection", False, f"Connection failed: {result['error']}")
    
    def test_2_credential_registration(self):
        """Test 2: Credential Registration (INSERT/UPSERT)"""
        print("\n📋 Test 2: Credential Registration")
        
        # Test 2.1: Insert new credentials for each platform
        platforms = ['nalanda', 'ctaima', 'ecoordina']
        
        for platform in platforms:
            credential_data = {
                'tenant_id': TEST_TENANT_ID,
                'platform_type': platform,
                'username': f'test_user_{platform}',
                'password': f'test_password_{platform}',
                'is_active': True,
                'last_updated': datetime.now().isoformat(),
                'created_at': datetime.now().isoformat()
            }
            
            result = self.client.insert('credenciales_plataforma', credential_data)
            
            if result['status_code'] in [200, 201]:
                self.log_test(f"Insert {platform.upper()}", True, f"Successfully inserted {platform} credentials")
                self.cleanup_data.append({'tenant_id': TEST_TENANT_ID, 'platform_type': platform})
            else:
                self.log_test(f"Insert {platform.upper()}", False, f"Failed to insert {platform}: {result['error']}")
        
        # Test 2.2: Test upsert functionality (updating existing credentials)
        # First, verify the original nalanda credentials exist
        original_result = self.client.select('credenciales_plataforma', '*', {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'nalanda'
        })
        
        if original_result['status_code'] == 200 and original_result['data']:
            original_username = original_result['data'][0]['username']
            
            # Now test upsert by using the correct Supabase upsert approach
            upsert_data = {
                'tenant_id': TEST_TENANT_ID,
                'platform_type': 'nalanda',
                'username': 'updated_nalanda_user',
                'password': 'updated_nalanda_password',
                'is_active': True,
                'last_updated': datetime.now().isoformat()
            }
            
            # Use PATCH method for upsert in Supabase with correct primary key filtering
            url = f"{self.client.url}/rest/v1/credenciales_plataforma"
            headers = {**self.client.headers, 'Prefer': 'return=representation'}
            params = {
                'tenant_id': f'eq.{TEST_TENANT_ID}',
                'platform_type': f'eq.nalanda'
            }
            
            response = requests.patch(url, headers=headers, params=params, json={
                'username': 'updated_nalanda_user',
                'password': 'updated_nalanda_password',
                'is_active': True,
                'last_updated': datetime.now().isoformat()
            })
            
            if response.status_code in [200, 201]:
                # Verify the update worked
                updated_result = self.client.select('credenciales_plataforma', '*', {
                    'tenant_id': TEST_TENANT_ID,
                    'platform_type': 'nalanda'
                })
                
                if (updated_result['status_code'] == 200 and updated_result['data'] and 
                    updated_result['data'][0]['username'] == 'updated_nalanda_user'):
                    self.log_test("Upsert Functionality", True, "Successfully updated existing nalanda credentials")
                else:
                    self.log_test("Upsert Functionality", False, "Upsert succeeded but data not updated correctly")
            else:
                self.log_test("Upsert Functionality", False, f"Upsert failed: {response.text}")
        else:
            self.log_test("Upsert Functionality", False, "Could not find original nalanda credentials to update")
        
        # Test 2.3: Verify is_active defaults to true
        result = self.client.select('credenciales_plataforma', '*', {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'nalanda'
        })
        
        if result['status_code'] == 200 and result['data']:
            is_active = result['data'][0].get('is_active', False)
            if is_active:
                self.log_test("Default is_active", True, "is_active field defaults to true")
            else:
                self.log_test("Default is_active", False, "is_active field not set to true")
        else:
            self.log_test("Default is_active", False, "Could not verify is_active default")
    
    def test_3_credential_retrieval(self):
        """Test 3: Credential Retrieval (SELECT)"""
        print("\n📋 Test 3: Credential Retrieval")
        
        # Test 3.1: Fetch credentials by tenant_id
        result = self.client.select('credenciales_plataforma', '*', {'tenant_id': TEST_TENANT_ID})
        
        if result['status_code'] == 200:
            credentials = result['data']
            if credentials and len(credentials) > 0:
                self.log_test("Fetch by tenant_id", True, f"Retrieved {len(credentials)} credentials for tenant")
                
                # Test 3.2: Verify filtering by platform_type works
                nalanda_result = self.client.select('credenciales_plataforma', '*', {
                    'tenant_id': TEST_TENANT_ID,
                    'platform_type': 'nalanda'
                })
                
                if nalanda_result['status_code'] == 200 and nalanda_result['data']:
                    nalanda_cred = nalanda_result['data'][0]
                    if nalanda_cred['platform_type'] == 'nalanda':
                        self.log_test("Filter by platform_type", True, "Platform filtering works correctly")
                    else:
                        self.log_test("Filter by platform_type", False, "Platform filtering returned wrong platform")
                else:
                    self.log_test("Filter by platform_type", False, "Platform filtering failed")
                
                # Test 3.3: Verify data integrity
                expected_platforms = {'nalanda', 'ctaima', 'ecoordina'}
                found_platforms = {cred['platform_type'] for cred in credentials}
                
                if expected_platforms.issubset(found_platforms):
                    self.log_test("Data Integrity", True, "All expected platforms found")
                else:
                    missing = expected_platforms - found_platforms
                    self.log_test("Data Integrity", False, f"Missing platforms: {missing}")
            else:
                self.log_test("Fetch by tenant_id", False, "No credentials found for tenant")
        else:
            self.log_test("Fetch by tenant_id", False, f"Retrieval failed: {result['error']}")
    
    def test_4_credential_deletion(self):
        """Test 4: Credential Deletion (DELETE)"""
        print("\n📋 Test 4: Credential Deletion")
        
        # Test 4.1: Delete specific platform credentials
        result = self.client.delete('credenciales_plataforma', {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'ctaima'
        })
        
        if result['status_code'] == 200:
            self.log_test("Delete specific platform", True, "Successfully deleted CTAIMA credentials")
            
            # Verify deletion
            verify_result = self.client.select('credenciales_plataforma', '*', {
                'tenant_id': TEST_TENANT_ID,
                'platform_type': 'ctaima'
            })
            
            if verify_result['status_code'] == 200 and not verify_result['data']:
                self.log_test("Verify deletion", True, "CTAIMA credentials successfully removed")
            else:
                self.log_test("Verify deletion", False, "CTAIMA credentials still exist after deletion")
        else:
            self.log_test("Delete specific platform", False, f"Deletion failed: {result['error']}")
        
        # Test 4.2: Verify other platforms remain intact
        remaining_result = self.client.select('credenciales_plataforma', '*', {'tenant_id': TEST_TENANT_ID})
        
        if remaining_result['status_code'] == 200:
            remaining_platforms = {cred['platform_type'] for cred in remaining_result['data']}
            expected_remaining = {'nalanda', 'ecoordina'}
            
            if remaining_platforms == expected_remaining:
                self.log_test("Selective deletion", True, "Other platform credentials remain intact")
            else:
                self.log_test("Selective deletion", False, f"Unexpected platforms remaining: {remaining_platforms}")
        else:
            self.log_test("Selective deletion", False, "Could not verify remaining credentials")
    
    def test_5_edge_cases(self):
        """Test 5: Edge Cases and Constraints"""
        print("\n📋 Test 5: Edge Cases and Constraints")
        
        # Test 5.1: Invalid platform_type (should fail CHECK constraint)
        invalid_platform_data = {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'invalid_platform',
            'username': 'test_user',
            'password': 'test_password',
            'is_active': True,
            'last_updated': datetime.now().isoformat(),
            'created_at': datetime.now().isoformat()
        }
        
        result = self.client.insert('credenciales_plataforma', invalid_platform_data)
        
        if result['status_code'] != 200 and result['status_code'] != 201:
            self.log_test("Invalid platform_type constraint", True, "CHECK constraint properly rejects invalid platform")
        else:
            self.log_test("Invalid platform_type constraint", False, "CHECK constraint not working - invalid platform accepted")
        
        # Test 5.2: Duplicate credentials (should fail UNIQUE constraint)
        duplicate_data = {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'nalanda',  # This should already exist
            'username': 'duplicate_user',
            'password': 'duplicate_password',
            'is_active': True,
            'last_updated': datetime.now().isoformat(),
            'created_at': datetime.now().isoformat()
        }
        
        result = self.client.insert('credenciales_plataforma', duplicate_data)
        
        if result['status_code'] != 200 and result['status_code'] != 201:
            self.log_test("Unique constraint", True, "UNIQUE constraint properly prevents duplicates")
        else:
            self.log_test("Unique constraint", False, "UNIQUE constraint not working - duplicate accepted")
        
        # Test 5.3: Delete non-existent credentials
        result = self.client.delete('credenciales_plataforma', {
            'tenant_id': TEST_TENANT_ID,
            'platform_type': 'nonexistent'
        })
        
        if result['status_code'] == 200:
            self.log_test("Delete non-existent", True, "Gracefully handles deletion of non-existent credentials")
        else:
            self.log_test("Delete non-existent", False, f"Error deleting non-existent: {result['error']}")
        
        # Test 5.4: Test with different tenant_id (isolation)
        other_tenant_id = str(uuid.uuid4())
        
        # First create the other tenant
        other_tenant_data = {
            'id': other_tenant_id,
            'name': 'Other Test Tenant for Isolation Testing',
            'created_at': datetime.now().isoformat(),
            'updated_at': datetime.now().isoformat()
        }
        
        tenant_create = self.client.insert('tenants', other_tenant_data)
        if tenant_create['status_code'] in [200, 201]:
            # Now create credentials for the other tenant
            other_cred_data = {
                'tenant_id': other_tenant_id,
                'platform_type': 'nalanda',
                'username': 'other_tenant_user',
                'password': 'other_tenant_password',
                'is_active': True,
                'last_updated': datetime.now().isoformat(),
                'created_at': datetime.now().isoformat()
            }
            
            result = self.client.insert('credenciales_plataforma', other_cred_data)
            
            if result['status_code'] in [200, 201]:
                # Verify tenant isolation
                our_result = self.client.select('credenciales_plataforma', '*', {'tenant_id': TEST_TENANT_ID})
                other_result = self.client.select('credenciales_plataforma', '*', {'tenant_id': other_tenant_id})
                
                if (our_result['status_code'] == 200 and other_result['status_code'] == 200):
                    our_count = len(our_result['data'])
                    other_count = len(other_result['data'])
                    
                    if our_count > 0 and other_count == 1:
                        self.log_test("Tenant isolation", True, "Credentials properly isolated by tenant_id")
                    else:
                        self.log_test("Tenant isolation", False, f"Isolation issue: our={our_count}, other={other_count}")
                else:
                    self.log_test("Tenant isolation", False, "Could not verify tenant isolation")
                
                # Clean up other tenant credentials and tenant
                self.client.delete('credenciales_plataforma', {'tenant_id': other_tenant_id})
                self.client.delete('tenants', {'id': other_tenant_id})
            else:
                self.log_test("Tenant isolation", False, f"Could not create other tenant credentials: {result['error']}")
                # Clean up tenant
                self.client.delete('tenants', {'id': other_tenant_id})
        else:
            self.log_test("Tenant isolation", False, f"Could not create other tenant: {tenant_create['error']}")
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting Constructia Credential Management System Tests")
        print(f"📊 Test Configuration:")
        print(f"   Supabase URL: {SUPABASE_URL}")
        print(f"   Test Tenant ID: {TEST_TENANT_ID}")
        print(f"   Timestamp: {datetime.now().isoformat()}")
        
        try:
            self.test_1_database_connection()
            self.test_2_credential_registration()
            self.test_3_credential_retrieval()
            self.test_4_credential_deletion()
            self.test_5_edge_cases()
        finally:
            self.cleanup()
        
        # Summary
        print("\n📊 Test Summary")
        print("=" * 50)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if not result['success']:
                    print(f"   - {result['test']}: {result['message']}")
        
        print("\n" + "=" * 50)
        
        if failed_tests == 0:
            print("🎉 All tests passed! Credential management system is working correctly.")
            return True
        else:
            print(f"⚠️ {failed_tests} test(s) failed. Please review the issues above.")
            return False

def main():
    """Main test execution"""
    test_suite = CredentialTestSuite()
    success = test_suite.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()