# PCI-DSS Compliance Audit Response Walkthrough
*Enterprise Administrator's Assessment Guide*

---

## Overview

This walkthrough provides detailed steps for responding to PCI-DSS compliance assessments, including QSA (Qualified Security Assessor) audits, SAQ (Self-Assessment Questionnaire) completion, and ASV (Approved Scanning Vendor) scan remediation.

**Assessment Type**: On-site Assessment / SAQ-D  
**QSA Firm**: [QSA Company Name]  
**Compliance Level**: Service Provider Level 2  
**Assessment Period**: January 1, 2024 - December 31, 2024  
**Target Completion**: [Date]

---

## Step 1: Pre-Assessment Preparation

### 1.1 Scope Definition and Network Segmentation

```bash
# Generate network segmentation documentation
python3 scripts/compliance/pci-network-diagram.py \
    --include-cde \
    --show-segmentation \
    --validate-isolation \
    --output reports/compliance/pci/network_diagram.pdf
```

**Example Network Segmentation Evidence**:
```
CARDHOLDER DATA ENVIRONMENT (CDE) SCOPE
Last Updated: December 1, 2024

1. CDE SYSTEMS (IN SCOPE):
   - Payment API Gateway (10.100.1.10-20)
   - Payment Processing Database (10.100.2.10)
   - Tokenization Service (10.100.3.10)
   - Key Management Service (10.100.4.10)
   Total: 13 systems

2. CONNECTED SYSTEMS (IN SCOPE):
   - Web Application Servers (10.101.1.0/24)
   - Administrative Jump Hosts (10.101.2.10-11)
   - Log Collection Servers (10.101.3.10-12)
   Total: 47 systems

3. SEGMENTATION VALIDATION:
   Last Test: November 15, 2024
   Method: Penetration testing from out-of-scope to CDE
   
   Test Results:
   ✓ No connectivity from Corporate to CDE
   ✓ No connectivity from Guest WiFi to CDE
   ✓ No connectivity from Dev/Test to CDE
   ✓ Firewall rules validated (deny all, allow specific)
   
   Evidence: segmentation_test_report_2024Q4.pdf

4. OUT OF SCOPE CONFIRMATION:
   - Development Environment: Isolated, no real card data
   - Corporate Network: Physically segmented
   - Guest Networks: Separate internet connection
   
5. DATA FLOW DIAGRAM:
   [Visual diagram showing card data flow]
   
   Flow Description:
   1. Customer enters card data in web form (TLS 1.3)
   2. Data transmitted to Payment API (10.100.1.10)
   3. API calls Tokenization Service (10.100.3.10)
   4. Token returned, card data not stored
   5. Token used for all subsequent operations
```

### 1.2 Asset Inventory

```bash
# Generate CDE asset inventory
python3 scripts/compliance/pci-asset-inventory.py \
    --environment "production" \
    --include-versions \
    --include-patches \
    --output reports/compliance/pci/asset_inventory.xlsx
```

**Example Asset Inventory**:
```
PCI-DSS ASSET INVENTORY
Generated: December 1, 2024

CRITICAL ASSETS IN CDE:

1. PAYMENT API GATEWAY
   Hostname: pci-api-01.secure.internal
   IP: 10.100.1.10
   OS: Ubuntu 22.04.3 LTS
   Role: API endpoint for payment processing
   Services: nginx 1.24.0, payment-api v2.3.1
   Last Patched: November 28, 2024
   Vulnerability Scan: November 30, 2024 (Clean)
   
2. PAYMENT DATABASE
   Hostname: pci-db-01.secure.internal
   IP: 10.100.2.10
   OS: Ubuntu 22.04.3 LTS
   Database: PostgreSQL 15.4
   Encryption: TDE enabled (AES-256)
   Last Patched: November 28, 2024
   Backup Encryption: Yes (separate key)
   
3. TOKENIZATION SERVICE
   Hostname: pci-token-01.secure.internal
   IP: 10.100.3.10
   OS: Ubuntu 22.04.3 LTS
   Service: tokenizer v3.1.0
   HSM Integration: Thales nShield Connect
   Token Format: Format-preserving (FPE)
   
[Full inventory: 60 systems total]
```

---

## Step 2: Requirement 1 - Firewall Configuration

### 2.1 Firewall Standards and Configuration

```bash
# Extract firewall configurations
python3 scripts/compliance/extract-firewall-config.py \
    --devices "all" \
    --sanitize-sensitive \
    --validate-rules \
    --output evidence/pci/req1/firewall_configs/
```

**Example Firewall Configuration Evidence**:
```
FIREWALL: pci-fw-01 (Palo Alto PA-5250)
Last Change: November 1, 2024
Change Ticket: CHG-2024-4521

RULE REVIEW EVIDENCE:

1. INBOUND RULES TO CDE:
   Rule #100: HTTPS from Web Tier to API Gateway
   Source: 10.101.1.0/24
   Dest: 10.100.1.10
   Port: 443
   Action: Allow
   Business Justification: Required for payment processing
   Last Review: October 15, 2024
   
   Rule #101: Database Access from API
   Source: 10.100.1.10-20
   Dest: 10.100.2.10
   Port: 5432
   Action: Allow
   Business Justification: API to database communication
   Last Review: October 15, 2024

2. OUTBOUND RULES FROM CDE:
   Rule #200: Payment Processor API
   Source: 10.100.1.10-20
   Dest: processor.example.com (52.10.x.x)
   Port: 443
   Action: Allow
   Business Justification: Card authorization
   
3. DENY ALL RULE:
   Rule #999: Deny All
   Source: Any
   Dest: Any
   Port: Any
   Action: Deny
   Log: Yes

4. CONFIGURATION STANDARDS:
   ✓ Default passwords changed
   ✓ SNMP community strings changed
   ✓ Unnecessary services disabled
   ✓ Time synchronization configured
   ✓ Logging to central SIEM
```

### 2.2 Network Diagram and Data Flows

```bash
# Generate detailed network documentation
python3 scripts/compliance/generate-network-docs.py \
    --include-all-flows \
    --show-security-controls \
    --output reports/compliance/pci/network_documentation.pdf
```

---

## Step 3: Requirement 2 - Vendor Defaults

### 3.1 Configuration Standards Documentation

```bash
# Document configuration standards
python3 scripts/compliance/document-config-standards.py \
    --framework "pci" \
    --include-hardening \
    --output reports/compliance/pci/config_standards.pdf
```

**Example Hardening Evidence**:
```
SYSTEM HARDENING CHECKLIST
System: pci-api-01
Completed: November 28, 2024

✓ DEFAULT CREDENTIALS:
  - Root password changed
  - Default application accounts removed
  - Service accounts use strong passwords
  
✓ UNNECESSARY SERVICES:
  Services Removed/Disabled:
  - telnet (removed)
  - ftp (removed)
  - rsh/rlogin (removed)
  - tftp (removed)
  - Print services (disabled)
  
  Verification:
  $ systemctl list-unit-files | grep -E "telnet|ftp|rsh|tftp"
  [No results - services not installed]

✓ SECURITY PARAMETERS:
  /etc/sysctl.conf:
  net.ipv4.ip_forward = 0
  net.ipv4.conf.all.accept_redirects = 0
  net.ipv4.conf.all.send_redirects = 0
  net.ipv4.tcp_syncookies = 1
  kernel.randomize_va_space = 2
  
✓ PATCH MANAGEMENT:
  Automated Updates: Enabled (security only)
  Patch Window: Sunday 2:00-4:00 AM
  Last Patch Date: November 26, 2024
  Pending Patches: 0
```

### 3.2 Inventory of Default Passwords

```bash
# Scan for default credentials
python3 scripts/compliance/scan-default-creds.py \
    --scope "cde" \
    --check-applications \
    --check-databases \
    --output reports/compliance/pci/default_password_scan.txt
```

**Scan Results**:
```
DEFAULT PASSWORD SCAN RESULTS
Scan Date: December 1, 2024
Systems Scanned: 60

RESULTS: ALL CLEAR ✓

DETAILS:
- Database default accounts: 0 found
- Application default logins: 0 found  
- Service default passwords: 0 found
- Network device defaults: 0 found

VERIFICATION QUERIES:

PostgreSQL:
$ psql -c "SELECT usename FROM pg_user WHERE passwd IS NULL;"
 usename 
---------
(0 rows)

MySQL:
$ mysql -e "SELECT User, Host FROM mysql.user WHERE authentication_string = '';"
Empty set (0.00 sec)

Application Scan:
$ python3 check_app_defaults.py --app payment-api
[2024-12-01 10:00:00] Checking payment-api...
[2024-12-01 10:00:01] No default credentials found
[2024-12-01 10:00:01] Custom auth configured properly
```

---

## Step 4: Requirement 3 - Cardholder Data Protection

### 4.1 Data Retention and Disposal

```bash
# Generate data retention evidence
python3 scripts/compliance/data-retention-audit.py \
    --check-all-systems \
    --verify-disposal \
    --output reports/compliance/pci/data_retention.pdf
```

**Example Data Retention Evidence**:
```
CARDHOLDER DATA RETENTION AUDIT
Audit Date: December 1, 2024

1. DATA DISCOVERY RESULTS:
   Systems Scanned: 60
   Cardholder Data Found: 3 locations (all authorized)
   
   Location 1: Tokenization Service
   - Data Type: Transient (RAM only during tokenization)
   - Retention: <1 second (immediate tokenization)
   - Evidence: Memory dump shows no card data
   
   Location 2: Payment Logs
   - Data Type: Truncated PAN (First 6, Last 4)
   - Retention: 90 days (business requirement)
   - Disposal: Automated daily purge
   
   Location 3: Audit Logs
   - Data Type: Masked PAN (****1234)
   - Retention: 1 year (compliance requirement)
   - Protection: Encrypted, access restricted

2. PROHIBITED DATA SEARCH:
   ✓ Full track data: NOT FOUND
   ✓ CVV/CVV2: NOT FOUND
   ✓ PIN/PIN blocks: NOT FOUND
   
   Verification Commands:
   # Search for track data patterns
   $ grep -r "%B[0-9]\{13,19\}\^" /var/log/
   No matches found
   
   # Search for potential CVV storage
   $ find /data -type f -exec grep -l "[0-9]\{3,4\}" {} \; | \
     xargs -I {} python3 check_cvv_patterns.py {}
   No CVV patterns detected

3. DATA DISPOSAL VERIFICATION:
   
   Disposal Job: daily-pan-purge
   Last Run: 2024-12-01 02:00:00
   Records Purged: 1,234
   
   Verification Query:
   SELECT COUNT(*) FROM payment_logs 
   WHERE created_at < NOW() - INTERVAL '90 days';
   
   count 
   -------
       0
   (1 row)
```

### 4.2 Encryption Implementation

```bash
# Document encryption implementation
python3 scripts/compliance/document-encryption.py \
    --include-key-management \
    --include-algorithms \
    --output reports/compliance/pci/encryption_report.pdf
```

**Example Encryption Documentation**:
```
ENCRYPTION IMPLEMENTATION REPORT

1. ENCRYPTION AT REST:

   Database Encryption (PostgreSQL TDE):
   - Algorithm: AES-256-GCM
   - Key Management: AWS KMS
   - Key Rotation: Annual (last: 2024-10-01)
   - Master Key: arn:aws:kms:us-east-1:123456789:key/abc-def
   
   Verification:
   postgres=# SELECT name, setting FROM pg_settings 
             WHERE name LIKE '%encrypt%';
           name           |    setting    
   ----------------------+--------------
    data_encryption_cipher| AES256
    data_encryption_enabled| on

   File System Encryption:
   - Method: LUKS full disk encryption
   - Algorithm: AES-256-XTS
   - Key Storage: TPM 2.0

2. ENCRYPTION IN TRANSIT:

   TLS Configuration:
   - Minimum Version: TLS 1.2
   - Cipher Suites:
     • TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384
     • TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256
   
   Certificate Details:
   - CA: DigiCert
   - Expiration: 2025-06-15
   - Key Size: RSA 2048-bit
   - SANs: api.payments.example.com

3. ENCRYPTION KEY MANAGEMENT:

   Key Hierarchy:
   - Master Key: HSM-protected (Thales nShield)
   - Key Encryption Keys: Rotated quarterly
   - Data Encryption Keys: Unique per record
   
   Key Access Audit:
   Last 30 days: 12,456 operations
   Unauthorized attempts: 0
   Key rotation completed: ✓
```

### 4.3 Cardholder Data Masking

```bash
# Test data masking implementation
python3 scripts/compliance/test-data-masking.py \
    --test-all-interfaces \
    --verify-consistency \
    --output reports/compliance/pci/masking_tests.txt
```

**Example Masking Test Results**:
```
DATA MASKING TEST RESULTS

Test 1: API Response Masking
Endpoint: GET /api/v1/transactions/12345
Response:
{
  "transaction_id": "12345",
  "card_number": "411111******1111",
  "amount": 100.00,
  "status": "approved"
}
Result: PASS ✓ (PAN properly masked)

Test 2: Log File Masking
Log Entry:
2024-12-01 10:00:00 [INFO] Payment processed: card=****1234 amount=100.00
Result: PASS ✓ (Only last 4 digits shown)

Test 3: Database Query Masking
Query: SELECT * FROM transactions WHERE id = 12345;
Result:
 id  | masked_pan    | amount | status
-----+--------------+--------+----------
12345| ****1234     | 100.00 | approved
Result: PASS ✓ (Full PAN not accessible)

Test 4: Admin Interface Masking
Screen: Transaction Details
Display: 4111 11** **** 1111
Result: PASS ✓ (BIN + Last 4 only)
```

---

## Step 5: Requirement 4 - Encrypted Transmission

### 5.1 Transmission Security Testing

```bash
# Test encryption in transit
python3 scripts/compliance/test-transmission-security.py \
    --scan-all-endpoints \
    --check-certificates \
    --verify-protocols \
    --output reports/compliance/pci/transmission_security.pdf
```

**Example Transmission Security Report**:
```
TRANSMISSION SECURITY ASSESSMENT

1. PUBLIC ENDPOINT SCAN:

   Endpoint: https://api.payments.example.com
   
   SSL/TLS Configuration:
   ✓ TLS 1.2: Enabled
   ✓ TLS 1.3: Enabled
   ✗ TLS 1.1: Disabled
   ✗ TLS 1.0: Disabled
   ✗ SSL 3.0: Disabled
   ✗ SSL 2.0: Disabled
   
   Certificate:
   ✓ Valid: Yes
   ✓ Expiry: 2025-06-15 (196 days)
   ✓ Chain: Complete
   ✓ Key Size: 2048 bits
   ✓ Signature: SHA256withRSA
   
   Vulnerabilities:
   ✓ Heartbleed: Not vulnerable
   ✓ POODLE: Not vulnerable
   ✓ BEAST: Not vulnerable
   ✓ CRIME: Not vulnerable

2. INTERNAL COMMUNICATIONS:

   Service-to-Service:
   - Protocol: mTLS (mutual TLS)
   - Certificate Management: Vault PKI
   - Rotation: Every 30 days
   
   Database Connections:
   - Encryption: Required (sslmode=require)
   - Certificate Validation: Yes
   
   Example Connection String:
   postgresql://user:pass@10.100.2.10:5432/payments?sslmode=require&sslcert=client.crt&sslkey=client.key

3. WIRELESS NETWORKS:
   
   CDE Wireless: NOT PRESENT ✓
   Corporate Wireless: WPA2-Enterprise
   Guest Wireless: Isolated VLAN
```

### 5.2 Email and End-User Messaging

```bash
# Verify no unencrypted CHD transmission
python3 scripts/compliance/scan-email-systems.py \
    --check-templates \
    --scan-history \
    --output reports/compliance/pci/email_scan.txt
```

---

## Step 6: Requirements 5 & 6 - Vulnerability Management

### 6.1 Anti-Virus Deployment

```bash
# Generate AV deployment report
python3 scripts/compliance/av-deployment-report.py \
    --all-systems \
    --check-updates \
    --verify-scans \
    --output reports/compliance/pci/antivirus_report.pdf
```

**Example Anti-Virus Evidence**:
```
ANTI-VIRUS DEPLOYMENT REPORT

1. DEPLOYMENT STATUS:
   Total CDE Systems: 60
   AV Deployed: 60 (100%)
   Solution: CrowdStrike Falcon
   
2. UPDATE STATUS:
   Definition Version: 2024.12.01.003
   Last Update: 2024-12-01 06:00:00
   Update Frequency: Every 4 hours
   All Systems Current: YES ✓

3. SCAN CONFIGURATION:
   Real-time Protection: Enabled
   Scheduled Scans: Daily 02:00
   On-Access Scanning: Enabled
   Archive Scanning: Enabled
   
4. RECENT DETECTION ACTIVITY:
   Last 30 Days:
   - Threats Detected: 3
   - Threats Blocked: 3
   - False Positives: 1
   
   Sample Detection:
   Date: 2024-11-15 14:32:00
   System: pci-web-02
   Threat: Suspicious.PowerShell.Command
   Action: Blocked and Quarantined
   Investigation: Confirmed false positive
```

### 6.2 Vulnerability Scanning

```bash
# Compile vulnerability scan results
python3 scripts/compliance/compile-vuln-scans.py \
    --last-4-quarters \
    --include-remediation \
    --output reports/compliance/pci/vulnerability_scans.pdf
```

**Example Quarterly Scan Results**:
```
QUARTERLY VULNERABILITY SCAN SUMMARY

Q4 2024 SCAN (November 30, 2024):
ASV: SecurityMetrics
Scan ID: SM-2024-Q4-12345

RESULTS: PASS ✓

Findings Summary:
- Critical (CVSS 10): 0
- High (CVSS 7.0-9.9): 0
- Medium (CVSS 4.0-6.9): 0
- Low (CVSS 0.1-3.9): 3

Low Severity Findings:
1. SSL Certificate Expiry Warning (196 days)
2. HTTP TRACE method enabled (informational)
3. Apache version disclosure in headers

Q3 2024 SCAN (August 31, 2024):
RESULTS: PASS ✓
- Initial Scan: 2 High findings
- Remediation: Completed September 5
- Rescan: September 7 (Clean)

Q2 2024 SCAN (May 31, 2024):
RESULTS: PASS ✓
- No findings above 4.0

Q1 2024 SCAN (February 29, 2024):
RESULTS: PASS ✓
- No findings above 4.0
```

### 6.3 Penetration Testing

```bash
# Document penetration test results
python3 scripts/compliance/document-pentest.py \
    --report "pentest_report_2024.pdf" \
    --extract-findings \
    --track-remediation \
    --output reports/compliance/pci/pentest_summary.md
```

**Example Penetration Test Summary**:
```
PENETRATION TEST SUMMARY
Test Date: September 15-20, 2024
Testing Firm: NCC Group

SCOPE:
- External: api.payments.example.com
- Internal: CDE network segment
- Application: Payment processing application
- Social Engineering: Excluded

METHODOLOGY:
- OWASP Testing Guide
- PCI DSS Testing Procedures
- NIST 800-115

FINDINGS SUMMARY:
Critical: 0
High: 0
Medium: 2 (Remediated)
Low: 5
Informational: 8

MEDIUM FINDINGS (REMEDIATED):

1. Insufficient Rate Limiting on API
   Risk: Potential DoS
   Remediation: Implemented rate limiting (100 req/min)
   Retest Date: October 1, 2024
   Status: RESOLVED ✓

2. Verbose Error Messages
   Risk: Information disclosure
   Remediation: Implemented generic error responses
   Retest Date: October 1, 2024  
   Status: RESOLVED ✓

SEGMENTATION TEST:
✓ No paths found from Corporate to CDE
✓ All firewall rules validated
✓ No lateral movement possible
```

---

## Step 7: Requirements 7-9 - Access Control

### 7.1 Business Need-to-Know

```bash
# Generate access control matrix
python3 scripts/compliance/generate-access-matrix.py \
    --include-justifications \
    --map-to-roles \
    --output reports/compliance/pci/access_matrix.xlsx
```

**Example Access Matrix**:
```
ACCESS CONTROL MATRIX - CDE

ROLE-BASED ACCESS:

Role: Payment Operations
Systems Access:
- Payment API: Read/Write
- Payment Database: Read Only
- Tokenization Service: Execute
- Logs: Read (own actions)
Justification: Process payment transactions
Users Assigned: 5

Role: Payment Support
Systems Access:
- Payment API: Read Only
- Logs: Read (filtered)
- Reports: Read
Justification: Customer support
Users Assigned: 12

Role: Security Admin
Systems Access:
- All CDE Systems: Read
- Security Tools: Full
- Logs: Full Access
Justification: Security monitoring
Users Assigned: 3

PRIVILEGED ACCESS:

Account: pci-admin
Systems: All CDE systems
Privileges: root/Administrator
Users with Access: 2
Access Method: Jump host + MFA + Approval
Session Recording: Yes
Access Reviews: Monthly
```

### 7.2 Unique ID Assignment

```bash
# Audit user accounts
python3 scripts/compliance/audit-user-accounts.py \
    --scope "cde" \
    --check-uniqueness \
    --find-shared \
    --output reports/compliance/pci/user_audit.txt
```

**Example User Audit Results**:
```
USER ACCOUNT AUDIT - CDE SYSTEMS

TOTAL ACCOUNTS: 87
UNIQUE ACCOUNTS: 87 (100%) ✓
SHARED ACCOUNTS: 0 ✓
GENERIC ACCOUNTS: 0 ✓

ACCOUNT NAMING CONVENTION:
Format: [firstname].[lastname]
Example: john.smith

SYSTEM ACCOUNTS:
- postgres: Disabled login
- apache: Disabled login
- nginx: Disabled login

SAMPLE VERIFICATION:

System: pci-api-01
$ getent passwd | grep -E "^[a-z]+:" | grep -v "nologin$\|false$"
john.smith:x:1001:1001:John Smith:/home/john.smith:/bin/bash
jane.doe:x:1002:1002:Jane Doe:/home/jane.doe:/bin/bash

Last Login Audit:
$ last | head -20
john.smith  pts/0  10.0.1.50  Fri Dec 1 09:15   still logged in
jane.doe    pts/1  10.0.1.51  Fri Dec 1 08:30 - 09:00  (00:30)

No shared account usage detected ✓
```

### 7.3 Password Requirements

```bash
# Verify password policy
python3 scripts/compliance/verify-password-policy.py \
    --check-complexity \
    --check-history \
    --check-expiration \
    --output reports/compliance/pci/password_policy.txt
```

**Example Password Policy Verification**:
```
PASSWORD POLICY VERIFICATION

POLICY CONFIGURATION:

Linux Systems (PAM):
/etc/pam.d/common-password:
password requisite pam_pwquality.so retry=3 minlen=12 ucredit=-1 lcredit=-1 dcredit=-1 ocredit=-1

Complexity Requirements:
✓ Minimum Length: 12 characters
✓ Uppercase: Required (1+)
✓ Lowercase: Required (1+)
✓ Numbers: Required (1+)
✓ Special Characters: Required (1+)

Password History:
/etc/pam.d/common-password:
password required pam_pwhistory.so remember=4
✓ History: 4 passwords remembered

Password Expiration:
/etc/login.defs:
PASS_MAX_DAYS 90
PASS_MIN_DAYS 1
PASS_WARN_AGE 7

✓ Maximum Age: 90 days
✓ Minimum Age: 1 day
✓ Warning: 7 days

Account Lockout:
/etc/pam.d/common-auth:
auth required pam_faillock.so deny=6 unlock_time=1800

✓ Lockout Threshold: 6 attempts
✓ Lockout Duration: 30 minutes
```

---

## Step 8: Requirement 10 - Logging and Monitoring

### 8.1 Audit Trail Configuration

```bash
# Generate logging configuration report
python3 scripts/compliance/audit-logging-config.py \
    --verify-all-events \
    --check-retention \
    --test-integrity \
    --output reports/compliance/pci/logging_config.pdf
```

**Example Logging Configuration**:
```
AUDIT LOGGING CONFIGURATION

LOG SOURCES CONFIGURED:

1. USER ACCESS EVENTS:
   Source: Linux audit daemon
   Config: /etc/audit/audit.rules
   
   Key Rules:
   -w /var/log/lastlog -p wa -k logins
   -w /var/log/faillog -p wa -k logins
   -w /var/log/sudo.log -p wa -k privileged
   
   Sample Log Entry:
   type=USER_LOGIN msg=audit(1701432000.123:456): pid=1234 uid=0 auid=1001 user="john.smith" exe="/usr/bin/sshd" hostname=10.0.1.50 terminal=ssh res=success

2. PRIVILEGED ACTIONS:
   Source: sudo logs + auditd
   
   Sample Entry:
   Dec 1 10:00:00 pci-api-01 sudo: john.smith : TTY=pts/0 ; PWD=/home/john.smith ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx

3. DATABASE ACCESS:
   PostgreSQL Configuration:
   log_connections = on
   log_disconnections = on
   log_statement = 'all'
   
   Sample Entry:
   2024-12-01 10:00:00 UTC [1234]: [1-1] user=payment_api,db=payments,client=10.100.1.10 LOG: connection authorized: user=payment_api database=payments

4. APPLICATION LOGS:
   Format: JSON structured
   
   Sample Entry:
   {"timestamp":"2024-12-01T10:00:00Z","level":"INFO","event":"payment_processed","user":"john.smith","card_masked":"****1234","amount":100.00,"result":"approved","ip":"10.0.1.50"}

LOG RETENTION:
- Online Retention: 90 days
- Archive Retention: 1 year
- Archive Location: S3 Glacier
- Encryption: Yes (AES-256)

LOG INTEGRITY:
- Method: SHA-256 hash chain
- Verification: Daily automated check
- Last Verification: 2024-12-01 02:00:00
- Result: PASS - No tampering detected
```

### 8.2 Log Review Process

```bash
# Generate log review evidence
python3 scripts/compliance/log-review-evidence.py \
    --period "last_quarter" \
    --include-exceptions \
    --output reports/compliance/pci/log_reviews/
```

**Example Daily Log Review**:
```
DAILY LOG REVIEW CHECKLIST
Date: December 1, 2024
Reviewer: Security Team

REVIEW ITEMS:

✓ 1. Failed Login Attempts
   Query: failed authentication
   Results: 12 attempts
   Action: Verified all legitimate (password resets)

✓ 2. Privilege Escalation
   Query: sudo commands
   Results: 23 commands
   Action: All authorized maintenance

✓ 3. Configuration Changes
   Query: system configuration modified
   Results: 2 changes
   Action: Matched to change tickets

✓ 4. Account Changes
   Query: user account created/modified/deleted
   Results: 1 deletion
   Action: Verified termination ticket

✓ 5. Access to Cardholder Data
   Query: payment database access
   Results: 1,234 queries
   Action: Normal volume, patterns verified

✓ 6. Security Alerts
   Query: IDS/IPS alerts
   Results: 3 alerts
   Action: False positives, tuning applied

EXCEPTIONS FOUND: 0
REVIEW COMPLETED: 10:30 AM
NEXT REVIEW DUE: December 2, 2024
```

---

## Step 9: Requirement 11 - Security Testing

### 9.1 Quarterly Scan Evidence

```bash
# Package quarterly scan results
./scripts/compliance/package-asv-scans.sh \
    --year 2024 \
    --include-attestations \
    --output evidence/pci/req11/asv_scans/
```

**ASV Scan Package Contents**:
```
evidence/pci/req11/asv_scans/
├── Q1_2024/
│   ├── Initial_Scan_20240229.pdf
│   ├── Attestation_Q1_2024.pdf
│   └── Executive_Summary_Q1.pdf
├── Q2_2024/
│   ├── Initial_Scan_20240531.pdf
│   ├── Attestation_Q2_2024.pdf
│   └── Executive_Summary_Q2.pdf
├── Q3_2024/
│   ├── Initial_Scan_20240831.pdf
│   ├── Remediation_Scan_20240907.pdf
│   ├── Attestation_Q3_2024.pdf
│   └── Executive_Summary_Q3.pdf
└── Q4_2024/
    ├── Initial_Scan_20241130.pdf
    ├── Attestation_Q4_2024.pdf
    └── Executive_Summary_Q4.pdf
```

### 9.2 Internal Vulnerability Scanning

```bash
# Generate internal scan report
python3 scripts/compliance/internal-scan-report.py \
    --frequency "monthly" \
    --last-12-months \
    --output reports/compliance/pci/internal_scans.pdf
```

### 9.3 File Integrity Monitoring

```bash
# Document FIM implementation
python3 scripts/compliance/document-fim.py \
    --show-config \
    --recent-alerts \
    --output reports/compliance/pci/fim_evidence.pdf
```

**Example FIM Evidence**:
```
FILE INTEGRITY MONITORING
Solution: AIDE + OSSEC

MONITORED PATHS:
- /etc (all configuration files)
- /bin, /sbin (system binaries)
- /usr/bin, /usr/sbin (user binaries)
- /var/www (web content)
- /opt/payment-api (application)

ALERT SUMMARY (Last 30 Days):
Total Alerts: 47
Authorized Changes: 45
Unauthorized Changes: 2 (investigated)

SAMPLE ALERT:
Date: 2024-11-28 03:00:00
File: /etc/nginx/nginx.conf
Change: Modified
Old Hash: 3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a
New Hash: 4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f
Investigation: Matched to CHG-2024-4521
Status: Authorized
```

---

## Step 10: Requirement 12 - Security Policy

### 10.1 Information Security Policy

```bash
# Generate policy compliance report
python3 scripts/compliance/policy-compliance-report.py \
    --all-policies \
    --check-reviews \
    --check-acknowledgments \
    --output reports/compliance/pci/policy_compliance.pdf
```

**Policy Compliance Evidence**:
```
INFORMATION SECURITY POLICY COMPLIANCE

POLICY INVENTORY:

1. Information Security Policy
   Version: 3.0
   Approved: 2024-01-15
   Last Review: 2024-10-01
   Next Review: 2025-01-15
   Owner: CISO
   
2. Acceptable Use Policy  
   Version: 2.5
   Last Review: 2024-09-15
   Acknowledgment Rate: 100% (87/87)
   
3. Incident Response Policy
   Version: 2.0
   Last Review: 2024-08-01
   Last Test: 2024-11-15
   
4. Access Control Policy
   Version: 2.2
   Last Review: 2024-07-15
   
5. Vendor Management Policy
   Version: 1.8
   Last Review: 2024-06-01
   
[Additional policies listed...]

EMPLOYEE ACKNOWLEDGMENTS:
Total Employees: 87
Acknowledgments Complete: 87 (100%)

Sample Acknowledgment Record:
Employee: john.smith
Policy: Information Security Policy v3.0
Date Acknowledged: 2024-01-20
Method: Electronic signature
Next Due: 2025-01-20
```

### 10.2 Security Awareness Training

```bash
# Generate training compliance report
python3 scripts/compliance/training-compliance.py \
    --framework "pci" \
    --include-completion \
    --include-test-scores \
    --output reports/compliance/pci/training_report.pdf
```

---

## Step 11: Compile Assessment Package

### 11.1 Generate Executive Summary

```bash
# Create executive summary
python3 scripts/compliance/pci-executive-summary.py \
    --period "2024" \
    --include-attestation \
    --output reports/compliance/pci/executive_summary.pdf
```

**Executive Summary Template**:
```
PCI-DSS COMPLIANCE EXECUTIVE SUMMARY
Ubiquity Harpoon Payment Processing
Assessment Year: 2024

COMPLIANCE STATUS: COMPLIANT ✓

1. SCOPE SUMMARY:
   - CDE Systems: 60
   - Payment Channels: API only
   - Transaction Volume: ~1M/month
   - Card Storage: None (tokenization only)
   
2. ASSESSMENT RESULTS:
   All 12 PCI DSS Requirements: COMPLIANT
   Quarterly ASV Scans: PASSED (4/4)
   Penetration Test: PASSED (September 2024)
   
3. KEY ACHIEVEMENTS:
   ✓ Zero cardholder data storage
   ✓ Full network segmentation validated
   ✓ 100% patch compliance
   ✓ All quarterly scans passed first attempt
   
4. COMPENSATING CONTROLS:
   None required - all requirements met
   
5. CONTINUOUS IMPROVEMENT:
   - Monthly internal scans (exceed requirement)
   - Weekly patch cycles
   - Quarterly segmentation testing
   - Annual security training

ATTESTATION:
I hereby attest that the above information is accurate and that Ubiquity Harpoon is compliant with PCI DSS version 4.0 requirements.

_______________________
John Smith, CEO
Date: _______________
```

### 11.2 Create Evidence Index

```bash
# Generate comprehensive evidence index
python3 scripts/compliance/create-evidence-matrix.py \
    --framework "pci" \
    --map-to-requirements \
    --output evidence/pci/EVIDENCE_INDEX.xlsx
```

### 11.3 Package for QSA

```bash
# Create QSA package
./scripts/compliance/package-pci-assessment.sh \
    --type "service-provider" \
    --level "2" \
    --year "2024" \
    --compress
```

**Package Contents**:
```
PCI_DSS_Assessment_2024/
├── 00_Executive_Summary.pdf
├── 01_Network_Documentation/
├── 02_Configuration_Standards/
├── 03_Cardholder_Data_Protection/
├── 04_Encryption_Evidence/
├── 05_Vulnerability_Management/
├── 06_Access_Control/
├── 07_Monitoring_and_Testing/
├── 08_Security_Policies/
├── 09_ASV_Scans/
├── 10_Penetration_Tests/
├── 11_AOC_Template.docx
└── 12_Evidence_Index.xlsx

Total Files: 523
Total Size: 2.8 GB
```

---

## Step 12: Ongoing Compliance

### 12.1 Quarterly Tasks

```bash
# Schedule quarterly compliance tasks
python3 scripts/compliance/schedule-pci-tasks.py \
    --quarter "Q1-2025" \
    --generate-calendar \
    --assign-owners \
    --output reports/compliance/pci/quarterly_tasks.ics
```

### 12.2 Daily Monitoring

```bash
# Run daily PCI compliance checks
./scripts/compliance/pci-daily-checks.sh
```

**Daily Check Output**:
```
PCI DAILY COMPLIANCE CHECK
Date: 2024-12-01

[✓] Configuration Changes: 0 unauthorized
[✓] FIM Alerts: 2 (all authorized)
[✓] Failed Logins: 12 (normal)
[✓] Privileged Access: 3 (approved)
[✓] AV Updates: Current on all systems
[✓] Critical Patches: None pending
[✓] Log Collection: 100% operational
[✓] Backup Status: Successful

OVERALL STATUS: COMPLIANT
Next Check: 2024-12-02 08:00:00
```

---

## Critical Success Factors

1. **Scoping Accuracy**: Ensure CDE is properly defined and minimized
2. **Evidence Quality**: Screenshots, logs, and documentation must be clear
3. **Consistency**: All evidence must tell the same story
4. **Continuous Compliance**: Don't just prepare for audits
5. **Team Training**: Everyone must understand their role
6. **Documentation**: Keep everything current and accessible
7. **Testing**: Regular testing prevents audit surprises

---

## Emergency Contacts

- QSA Lead: qsa@example.com
- ASV Support: asv@securitymetrics.com  
- Internal PCI Team: pci@ubiquity-harpoon.ai
- Emergency Response: security@ubiquity-harpoon.ai

---

*Maintained by Ubiquity Harpoon Security Team. Last Updated: December 2024*