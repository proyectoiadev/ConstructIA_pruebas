#!/usr/bin/env python3
"""
Simple Frontend Test for Credential Management System

This test verifies basic frontend functionality without requiring Selenium.
"""

import requests
import time
import json

class SimpleFrontendTest:
    """Simple frontend test suite"""
    
    def __init__(self):
        # Check if frontend is running on port 3000 (Vite) or other common ports
        self.possible_urls = [
            "http://localhost:3000",  # Vite dev server
            "http://localhost:5173",  # Vite alternative port
            "http://localhost:8080",  # Alternative dev server
            "http://localhost:4173"   # Vite preview
        ]
        self.frontend_url = None
        self.test_results = []
    
    def log_test(self, test_name: str, success: bool, message: str, details: str = None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        if details:
            print(f"   Details: {details}")
        
        self.test_results.append({
            'test': test_name,
            'success': success,
            'message': message,
            'details': details
        })
    
    def find_frontend_url(self):
        """Find which URL the frontend is running on"""
        print("🔍 Searching for frontend server...")
        
        for url in self.possible_urls:
            try:
                response = requests.get(url, timeout=5)
                if response.status_code == 200:
                    print(f"✅ Found frontend at: {url}")
                    self.frontend_url = url
                    return True
            except requests.exceptions.RequestException:
                continue
        
        print("❌ No frontend server found on common ports")
        return False
    
    def test_frontend_accessibility(self):
        """Test 1: Check if frontend is accessible"""
        print("\n📋 Test 1: Frontend Accessibility")
        
        if not self.find_frontend_url():
            self.log_test("Frontend Discovery", False, "No frontend server found")
            return False
        
        try:
            response = requests.get(self.frontend_url, timeout=10)
            if response.status_code == 200:
                self.log_test("Frontend Access", True, f"Frontend accessible at {self.frontend_url}")
                
                # Check if it's a React/Vite app
                content = response.text.lower()
                if any(indicator in content for indicator in ['react', 'vite', 'constructia']):
                    self.log_test("App Type Detection", True, "Detected React/Vite application")
                else:
                    self.log_test("App Type Detection", False, "Could not detect React/Vite application")
                
                return True
            else:
                self.log_test("Frontend Access", False, f"Frontend returned status {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            self.log_test("Frontend Access", False, f"Cannot access frontend: {e}")
            return False
    
    def test_static_assets(self):
        """Test 2: Check if static assets are served"""
        print("\n📋 Test 2: Static Assets")
        
        if not self.frontend_url:
            self.log_test("Static Assets", False, "No frontend URL available")
            return False
        
        # Common static asset paths for Vite apps
        asset_paths = [
            "/src/main.tsx",
            "/src/App.tsx", 
            "/src/index.css",
            "/vite.svg",
            "/favicon.ico"
        ]
        
        accessible_assets = 0
        for asset_path in asset_paths:
            try:
                response = requests.get(f"{self.frontend_url}{asset_path}", timeout=5)
                if response.status_code == 200:
                    accessible_assets += 1
            except requests.exceptions.RequestException:
                continue
        
        if accessible_assets > 0:
            self.log_test("Static Assets", True, f"Found {accessible_assets}/{len(asset_paths)} static assets")
            return True
        else:
            self.log_test("Static Assets", False, "No static assets accessible")
            return False
    
    def test_component_files(self):
        """Test 3: Check if credential management component files exist"""
        print("\n📋 Test 3: Component Files")
        
        if not self.frontend_url:
            self.log_test("Component Files", False, "No frontend URL available")
            return False
        
        # Try to access the credential management component
        component_paths = [
            "/src/components/client/PlatformCredentialsManager.tsx",
            "/src/components/common/ConfirmModal.tsx",
            "/src/hooks/useModal.tsx"
        ]
        
        accessible_components = 0
        for component_path in component_paths:
            try:
                response = requests.get(f"{self.frontend_url}{component_path}", timeout=5)
                if response.status_code == 200:
                    accessible_components += 1
                    
                    # Check if ConfirmModal is properly imported in PlatformCredentialsManager
                    if "PlatformCredentialsManager" in component_path:
                        content = response.text
                        if "ConfirmModal" in content and "import" in content:
                            self.log_test("ConfirmModal Import", True, "ConfirmModal properly imported")
                        else:
                            self.log_test("ConfirmModal Import", False, "ConfirmModal import not found")
                            
            except requests.exceptions.RequestException:
                continue
        
        if accessible_components > 0:
            self.log_test("Component Files", True, f"Found {accessible_components}/{len(component_paths)} component files")
            return True
        else:
            self.log_test("Component Files", False, "No component files accessible via HTTP")
            # This is expected in production builds, so we'll check the file system instead
            return self.check_component_files_filesystem()
    
    def check_component_files_filesystem(self):
        """Check component files on filesystem"""
        import os
        
        component_files = [
            "/app/src/components/client/PlatformCredentialsManager.tsx",
            "/app/src/components/common/ConfirmModal.tsx"
        ]
        
        existing_files = 0
        for file_path in component_files:
            if os.path.exists(file_path):
                existing_files += 1
                
                # Check ConfirmModal import in PlatformCredentialsManager
                if "PlatformCredentialsManager" in file_path:
                    try:
                        with open(file_path, 'r') as f:
                            content = f.read()
                            if "import ConfirmModal from '../common/ConfirmModal'" in content:
                                self.log_test("ConfirmModal Import (FS)", True, "ConfirmModal properly imported in component")
                            else:
                                self.log_test("ConfirmModal Import (FS)", False, "ConfirmModal import not found in component")
                    except Exception as e:
                        self.log_test("File Read Error", False, f"Could not read component file: {e}")
        
        if existing_files > 0:
            self.log_test("Component Files (FS)", True, f"Found {existing_files}/{len(component_files)} component files on filesystem")
            return True
        else:
            self.log_test("Component Files (FS)", False, "Component files not found on filesystem")
            return False
    
    def run_all_tests(self):
        """Run all frontend tests"""
        print("🚀 Starting Simple Frontend Tests")
        print("📊 Testing credential management system frontend")
        
        self.test_frontend_accessibility()
        
        if self.frontend_url:
            self.test_static_assets()
        
        self.test_component_files()
        
        # Summary
        print("\n📊 Frontend Test Summary")
        print("=" * 50)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        
        if total_tests > 0:
            print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if not result['success']:
                    print(f"   - {result['test']}: {result['message']}")
        
        print("\n" + "=" * 50)
        
        return passed_tests, failed_tests

def main():
    """Main test execution"""
    test_suite = SimpleFrontendTest()
    passed, failed = test_suite.run_all_tests()
    
    return passed, failed

if __name__ == "__main__":
    main()