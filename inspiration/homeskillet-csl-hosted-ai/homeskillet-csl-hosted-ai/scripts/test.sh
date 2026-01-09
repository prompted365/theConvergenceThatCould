#!/bin/bash
# Test script for Homeskillet Unified Orchestrator

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Base URL
BASE_URL="${BASE_URL:-http://localhost:8080}"

# Test results
PASSED=0
FAILED=0

# Test function
run_test() {
    local name="$1"
    local method="$2"
    local endpoint="$3"
    local data="$4"
    local expected_status="${5:-200}"
    
    echo -n "Testing $name... "
    
    if [[ "$method" == "GET" ]]; then
        response=$(curl -s -w "\n%{http_code}" "$BASE_URL$endpoint")
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" \
            -H "Content-Type: application/json" \
            -d "$data" \
            "$BASE_URL$endpoint")
    fi
    
    status=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n-1)
    
    if [[ "$status" == "$expected_status" ]]; then
        echo -e "${GREEN}✓ PASS${NC}"
        PASSED=$((PASSED + 1))
        if [[ -n "$body" ]]; then
            echo "  Response: $(echo $body | jq -c . 2>/dev/null || echo $body)"
        fi
    else
        echo -e "${RED}✗ FAIL${NC} (expected $expected_status, got $status)"
        FAILED=$((FAILED + 1))
        echo "  Response: $body"
    fi
    echo
}

echo "=== Homeskillet Unified Orchestrator Test Suite ==="
echo "Testing against: $BASE_URL"
echo

# Health check
run_test "Health Check" "GET" "/health"

# Classification tests
run_test "Simple Classification" "POST" "/classify" \
    '{"text": "What is 2+2?"}' 200

run_test "Complex Classification" "POST" "/classify" \
    '{"text": "Explain the theory of relativity and its implications for modern physics"}' 200

# Inference tests
run_test "Simple Inference" "POST" "/run" \
    '{"prompt": "Write a hello world function", "stream": false}' 200

# V2 Unified endpoint tests
run_test "Unified Processing (Native)" "POST" "/v2/unified" \
    '{"text": "Create a Python function to sort a list", "deployment": "Native"}' 200

# Covenant tests
run_test "Create Covenant" "POST" "/v2/covenant" \
    '{
        "title": "Test Covenant",
        "description": "Testing covenant creation",
        "reality_state": {
            "description": "Current state",
            "key_aspects": ["test1", "test2"]
        },
        "target_state": {
            "description": "Target state",
            "success_criteria": ["criteria1", "criteria2"]
        }
    }' 200

# Fragment processing test
run_test "Fragment Processing" "POST" "/v2/unified" \
    '{
        "text": "def test(): pass",
        "fragment_context": {
            "path": "test.py",
            "idx": 0,
            "lines": "1-1"
        },
        "deployment": "Native"
    }' 200

# Error handling tests
run_test "Invalid JSON" "POST" "/classify" \
    '{invalid json}' 400

run_test "Missing Required Field" "POST" "/classify" \
    '{"wrong_field": "test"}' 400

# Print summary
echo "=== Test Summary ==="
echo -e "Passed: ${GREEN}$PASSED${NC}"
echo -e "Failed: ${RED}$FAILED${NC}"
echo

if [[ $FAILED -eq 0 ]]; then
    echo -e "${GREEN}All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}Some tests failed${NC}"
    exit 1
fi