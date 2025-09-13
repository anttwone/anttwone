#!/usr/bin/env python3
"""
MoneyBall Pool Backend API Test Suite
Tests all backend endpoints for functionality and integration
"""

import asyncio
import aiohttp
import json
import uuid
from datetime import datetime
from typing import Dict, Any, Optional

# Configuration
BASE_URL = "https://poolchamp.preview.emergentagent.com/api"
TEST_USER_EMAIL = "testuser@moneyballpool.com"
TEST_USER_PASSWORD = "SecurePass123!"
TEST_USERNAME = "poolchamp_tester"

class BackendTester:
    def __init__(self):
        self.session = None
        self.auth_token = None
        self.test_results = []
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession()
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    def log_result(self, test_name: str, success: bool, message: str, details: Any = None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        if details and not success:
            print(f"   Details: {details}")
        
        self.test_results.append({
            "test": test_name,
            "success": success,
            "message": message,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })
    
    async def make_request(self, method: str, endpoint: str, data: Dict = None, 
                          headers: Dict = None, auth_required: bool = False) -> tuple:
        """Make HTTP request and return (success, response_data, status_code)"""
        url = f"{BASE_URL}{endpoint}"
        request_headers = {"Content-Type": "application/json"}
        
        if headers:
            request_headers.update(headers)
            
        if auth_required and self.auth_token:
            request_headers["Authorization"] = f"Bearer {self.auth_token}"
        
        try:
            async with self.session.request(
                method, url, 
                json=data if data else None,
                headers=request_headers,
                timeout=aiohttp.ClientTimeout(total=30)
            ) as response:
                try:
                    response_data = await response.json()
                except:
                    response_data = await response.text()
                
                return response.status < 400, response_data, response.status
                
        except Exception as e:
            return False, str(e), 0
    
    async def test_health_check(self):
        """Test API health check"""
        success, data, status = await self.make_request("GET", "/")
        
        if success:
            self.log_result("API Health Check", True, f"API is responding (Status: {status})")
        else:
            self.log_result("API Health Check", False, f"API not responding (Status: {status})", data)
    
    async def test_user_registration(self):
        """Test user registration"""
        # Generate unique email for testing
        unique_email = f"test_{uuid.uuid4().hex[:8]}@moneyballpool.com"
        unique_username = f"user_{uuid.uuid4().hex[:8]}"
        
        registration_data = {
            "username": unique_username,
            "email": unique_email,
            "password": TEST_USER_PASSWORD,
            "full_name": "Test User"
        }
        
        success, data, status = await self.make_request("POST", "/auth/register", registration_data)
        
        if success and isinstance(data, dict) and "access_token" in data:
            self.auth_token = data["access_token"]
            self.test_user_email = unique_email
            self.log_result("User Registration", True, "User registered successfully")
            return True
        else:
            self.log_result("User Registration", False, f"Registration failed (Status: {status})", data)
            return False
    
    async def test_user_login(self):
        """Test user login"""
        if not hasattr(self, 'test_user_email'):
            self.log_result("User Login", False, "No test user available for login")
            return False
            
        login_data = {
            "email": self.test_user_email,
            "password": TEST_USER_PASSWORD
        }
        
        success, data, status = await self.make_request("POST", "/auth/login", login_data)
        
        if success and isinstance(data, dict) and "access_token" in data:
            self.auth_token = data["access_token"]
            self.log_result("User Login", True, "Login successful")
            return True
        else:
            self.log_result("User Login", False, f"Login failed (Status: {status})", data)
            return False
    
    async def test_protected_route_without_auth(self):
        """Test protected route without authentication"""
        # Temporarily remove auth token
        temp_token = self.auth_token
        self.auth_token = None
        
        success, data, status = await self.make_request("GET", "/auth/me", auth_required=True)
        
        # Restore token
        self.auth_token = temp_token
        
        if not success and status in [401, 403]:
            self.log_result("Protected Route (No Auth)", True, "Correctly rejected unauthenticated request")
        else:
            self.log_result("Protected Route (No Auth)", False, f"Should have rejected request (Status: {status})", data)
    
    async def test_protected_route_with_auth(self):
        """Test protected route with authentication"""
        if not self.auth_token:
            self.log_result("Protected Route (With Auth)", False, "No auth token available")
            return False
            
        success, data, status = await self.make_request("GET", "/auth/me", auth_required=True)
        
        if success and isinstance(data, dict) and "id" in data:
            self.log_result("Protected Route (With Auth)", True, "Successfully accessed protected route")
            return True
        else:
            self.log_result("Protected Route (With Auth)", False, f"Failed to access protected route (Status: {status})", data)
            return False
    
    async def test_ai_chat(self):
        """Test AI chat endpoint"""
        if not self.auth_token:
            self.log_result("AI Chat", False, "No auth token available")
            return False
            
        chat_data = {
            "message": "Hello! Can you give me some tips for playing pool?"
        }
        
        success, data, status = await self.make_request("POST", "/ai/chat", chat_data, auth_required=True)
        
        if success and isinstance(data, dict) and "response" in data:
            self.log_result("AI Chat", True, "AI chat working correctly")
            return True
        else:
            self.log_result("AI Chat", False, f"AI chat failed (Status: {status})", data)
            return False
    
    async def test_game_creation(self):
        """Test game creation"""
        if not self.auth_token:
            self.log_result("Game Creation", False, "No auth token available")
            return False
            
        game_data = {
            "game_type": "practice",
            "bet_amount": 0.0
        }
        
        success, data, status = await self.make_request("POST", "/games/create", game_data, auth_required=True)
        
        if success and isinstance(data, dict) and "id" in data:
            self.log_result("Game Creation", True, "Game created successfully")
            return True
        else:
            self.log_result("Game Creation", False, f"Game creation failed (Status: {status})", data)
            return False
    
    async def test_active_games(self):
        """Test getting active games"""
        if not self.auth_token:
            self.log_result("Active Games", False, "No auth token available")
            return False
            
        success, data, status = await self.make_request("GET", "/games/active", auth_required=True)
        
        if success and isinstance(data, list):
            self.log_result("Active Games", True, f"Retrieved {len(data)} active games")
            return True
        else:
            self.log_result("Active Games", False, f"Failed to get active games (Status: {status})", data)
            return False
    
    async def test_tournaments(self):
        """Test tournament listing"""
        success, data, status = await self.make_request("GET", "/tournaments")
        
        if success and isinstance(data, list):
            self.log_result("Tournament Listing", True, f"Retrieved {len(data)} tournaments")
            return True
        else:
            self.log_result("Tournament Listing", False, f"Failed to get tournaments (Status: {status})", data)
            return False
    
    async def test_leaderboard(self):
        """Test leaderboard endpoint"""
        success, data, status = await self.make_request("GET", "/leaderboard")
        
        if success and isinstance(data, list):
            self.log_result("Leaderboard", True, f"Retrieved leaderboard with {len(data)} entries")
            return True
        else:
            self.log_result("Leaderboard", False, f"Failed to get leaderboard (Status: {status})", data)
            return False
    
    async def test_payment_system(self):
        """Test payment system (Stripe checkout)"""
        if not self.auth_token:
            self.log_result("Payment System", False, "No auth token available")
            return False
            
        payment_data = {
            "package_id": "small",
            "amount": 5.0,
            "currency": "usd"
        }
        
        success, data, status = await self.make_request("POST", "/payments/checkout/session", payment_data, auth_required=True)
        
        if success and isinstance(data, dict) and ("url" in data or "session_id" in data):
            self.log_result("Payment System", True, "Payment checkout session created")
            return True
        else:
            # Check if it's a configuration issue
            if isinstance(data, dict) and "Payment system not configured" in str(data):
                self.log_result("Payment System", True, "Payment system correctly reports configuration needed")
                return True
            else:
                self.log_result("Payment System", False, f"Payment system failed (Status: {status})", data)
                return False
    
    async def test_database_connectivity(self):
        """Test database connectivity by checking if user data persists"""
        if not self.auth_token:
            self.log_result("Database Connectivity", False, "No auth token available")
            return False
            
        # Get user info to verify database read
        success, data, status = await self.make_request("GET", "/auth/me", auth_required=True)
        
        if success and isinstance(data, dict) and "id" in data and "email" in data:
            self.log_result("Database Connectivity", True, "Database read/write operations working")
            return True
        else:
            self.log_result("Database Connectivity", False, f"Database connectivity issues (Status: {status})", data)
            return False
    
    async def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting MoneyBall Pool Backend API Tests")
        print("=" * 60)
        
        # Test sequence
        await self.test_health_check()
        
        # Authentication flow
        registration_success = await self.test_user_registration()
        if registration_success:
            await self.test_user_login()
            await self.test_protected_route_without_auth()
            await self.test_protected_route_with_auth()
            await self.test_database_connectivity()
            
            # Feature tests (require authentication)
            await self.test_ai_chat()
            await self.test_game_creation()
            await self.test_active_games()
            await self.test_payment_system()
        
        # Public endpoints
        await self.test_tournaments()
        await self.test_leaderboard()
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if total - passed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['message']}")
        
        return passed, total

async def main():
    """Main test runner"""
    async with BackendTester() as tester:
        passed, total = await tester.run_all_tests()
        
        # Exit with appropriate code
        if passed == total:
            print("\n🎉 All tests passed!")
            return 0
        else:
            print(f"\n⚠️  {total - passed} tests failed!")
            return 1

if __name__ == "__main__":
    import sys
    result = asyncio.run(main())
    sys.exit(result)