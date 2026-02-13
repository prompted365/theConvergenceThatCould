#!/bin/bash
echo "=== MANOR HEALTH CHECK ==="
echo "Timestamp: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo ""

echo "--- Port Status ---"
for port in 3000 3001 3002 6333 6379 9092 8001 50080; do
  if (echo >/dev/tcp/localhost/$port) 2>/dev/null; then
    echo "  Port $port: ACTIVE"
  elif curl -s --connect-timeout 2 http://localhost:$port > /dev/null 2>&1; then
    echo "  Port $port: ACTIVE"
  else
    echo "  Port $port: DOWN"
  fi
done

echo ""
echo "--- Docker Containers ---"
docker ps --format "table {{.Names}}\t{{.Status}}" 2>/dev/null || echo "  Docker: not accessible"

echo ""
echo "--- PM2 Processes ---"
pm2 jlist 2>/dev/null | python3 -c "
import sys, json
try:
    procs = json.load(sys.stdin)
    for p in procs:
        print(f\"  {p['name']}: {p['pm2_env']['status']}\")
except:
    print('  PM2: not running')
" 2>/dev/null

echo ""
echo "--- Disk Usage ---"
df -h / | tail -1 | awk '{print "  Root:", $5, "used of", $2}'

echo ""
echo "=== CHECK COMPLETE ==="
