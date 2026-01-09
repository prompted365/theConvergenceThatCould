# PCI-DSS Compliance Guide
*Ubiquity Harpoon Payment Card Data Security Framework*

---

## Overview

This guide ensures Ubiquity Harpoon meets all requirements of the Payment Card Industry Data Security Standard (PCI-DSS) for protecting cardholder data in GPU compute billing and payment processing.

## PCI-DSS Requirements

### Requirement 1: Firewall Configuration

#### Network Segmentation
```python
class PCINetworkSegmentation:
    def __init__(self):
        self.zones = {
            'cde': {  # Cardholder Data Environment
                'subnet': '10.0.1.0/24',
                'vlan': 100,
                'firewall_rules': 'strict',
                'access': 'minimal'
            },
            'dmz': {
                'subnet': '10.0.2.0/24',
                'vlan': 200,
                'firewall_rules': 'controlled',
                'access': 'limited'
            },
            'internal': {
                'subnet': '10.0.3.0/24',
                'vlan': 300,
                'firewall_rules': 'standard',
                'access': 'authenticated'
            },
            'management': {
                'subnet': '10.0.4.0/24',
                'vlan': 400,
                'firewall_rules': 'strict',
                'access': 'privileged'
            }
        }
        
    def configure_firewall_rules(self):
        """Configure PCI-compliant firewall rules"""
        
        rules = []
        
        # Deny all by default
        rules.append({
            'action': 'deny',
            'source': '0.0.0.0/0',
            'destination': '0.0.0.0/0',
            'protocol': 'all',
            'priority': 65535
        })
        
        # Allow only necessary CDE traffic
        rules.append({
            'action': 'allow',
            'source': self.zones['dmz']['subnet'],
            'destination': self.zones['cde']['subnet'],
            'protocol': 'https',
            'port': 443,
            'priority': 100
        })
        
        # Management access with MFA
        rules.append({
            'action': 'allow',
            'source': self.zones['management']['subnet'],
            'destination': self.zones['cde']['subnet'],
            'protocol': 'ssh',
            'port': 22,
            'condition': 'mfa_verified',
            'priority': 200
        })
        
        return rules
```

### Requirement 2: Default Security Parameters

```python
class PCISecurityHardening:
    def __init__(self):
        self.hardening_standards = {
            'os': 'CIS Benchmarks',
            'database': 'STIG',
            'applications': 'OWASP',
            'containers': 'CIS Docker Benchmark'
        }
        
    def harden_system(self, system_type):
        """Apply PCI security hardening"""
        
        hardening_tasks = [
            self.remove_default_accounts(),
            self.disable_unnecessary_services(),
            self.configure_secure_parameters(),
            self.enable_audit_logging(),
            self.apply_security_patches()
        ]
        
        results = []
        for task in hardening_tasks:
            result = task.execute()
            results.append(result)
            if not result.success:
                self.alert_security_team(result)
        
        return self.generate_hardening_report(results)
    
    def remove_default_accounts(self):
        """Remove or disable default accounts"""
        
        default_accounts = [
            'admin', 'root', 'guest', 'test',
            'postgres', 'mysql', 'oracle'
        ]
        
        for account in default_accounts:
            if self.account_exists(account):
                if account in ['root', 'postgres', 'mysql']:
                    self.disable_account(account)
                    self.change_default_password(account)
                else:
                    self.remove_account(account)
```

### Requirement 3: Cardholder Data Protection

```python
class CardholderDataProtection:
    def __init__(self):
        self.encryption_key = self.load_dek()  # Data Encryption Key
        self.allowed_storage_locations = ['secure_vault']
        self.retention_policy = timedelta(days=90)
        
    def process_payment_data(self, payment_data):
        """Process payment data securely"""
        
        # Validate input
        if not self.validate_payment_data(payment_data):
            raise ValueError("Invalid payment data format")
        
        # Tokenize immediately
        token = self.tokenize_card_data({
            'pan': payment_data.get('card_number'),
            'expiry': payment_data.get('expiry_date'),
            'cvv': payment_data.get('cvv')  # Never store CVV
        })
        
        # Create secure record
        secure_record = {
            'token': token,
            'cardholder_name': payment_data.get('cardholder_name'),
            'last_four': payment_data['card_number'][-4:],
            'card_brand': self.identify_card_brand(payment_data['card_number']),
            'created_at': datetime.now(),
            'expires_at': datetime.now() + self.retention_policy
        }
        
        # Encrypt sensitive fields
        secure_record['cardholder_name'] = self.encrypt_field(
            secure_record['cardholder_name']
        )
        
        # Clear original data from memory
        self.secure_clear(payment_data)
        
        return secure_record
    
    def tokenize_card_data(self, card_data):
        """Generate secure token for card data"""
        
        # Use format-preserving encryption
        token = self.fpe_encrypt(card_data['pan'])
        
        # Store mapping in secure vault
        self.secure_vault.store({
            'token': token,
            'pan_encrypted': self.aes_encrypt(card_data['pan']),
            'created_at': datetime.now(),
            'access_count': 0
        })
        
        # Never store CVV
        if 'cvv' in card_data:
            self.secure_clear(card_data['cvv'])
        
        return token
```

### Requirement 4: Encrypted Transmission

```python
class SecureTransmission:
    def __init__(self):
        self.min_tls_version = 'TLS1.2'
        self.allowed_ciphers = [
            'TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384',
            'TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256',
            'TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384'
        ]
        
    def configure_tls(self):
        """Configure PCI-compliant TLS"""
        
        ssl_context = ssl.create_default_context()
        
        # Set minimum TLS version
        ssl_context.minimum_version = ssl.TLSVersion.TLSv1_2
        
        # Configure cipher suites
        ssl_context.set_ciphers(':'.join(self.allowed_ciphers))
        
        # Enable certificate validation
        ssl_context.check_hostname = True
        ssl_context.verify_mode = ssl.CERT_REQUIRED
        
        # Configure HSTS
        ssl_context.options |= ssl.OP_NO_SSLv2
        ssl_context.options |= ssl.OP_NO_SSLv3
        ssl_context.options |= ssl.OP_NO_TLSv1
        ssl_context.options |= ssl.OP_NO_TLSv1_1
        
        return ssl_context
    
    def transmit_cardholder_data(self, data, endpoint):
        """Securely transmit cardholder data"""
        
        # Create secure connection
        ssl_context = self.configure_tls()
        
        # Add additional encryption layer
        encrypted_payload = self.encrypt_payload(data)
        
        # Create signed request
        request = {
            'payload': encrypted_payload,
            'timestamp': datetime.now().isoformat(),
            'nonce': self.generate_nonce(),
            'signature': self.sign_request(encrypted_payload)
        }
        
        # Transmit with verification
        response = self.secure_post(endpoint, request, ssl_context)
        
        # Verify response
        if not self.verify_response(response):
            raise SecurityError("Response verification failed")
        
        return response
```

### Requirement 5: Anti-virus Protection

```python
class AntiMalwareProtection:
    def __init__(self):
        self.av_engine = self.initialize_av_engine()
        self.scan_schedule = {
            'real_time': True,
            'full_scan': 'daily',
            'quick_scan': 'hourly',
            'definition_updates': 'every_4_hours'
        }
        
    def configure_antivirus(self):
        """Configure PCI-compliant antivirus"""
        
        config = {
            'real_time_protection': True,
            'scan_on_access': True,
            'scan_on_execution': True,
            'behavioral_analysis': True,
            'heuristic_analysis': True,
            'quarantine_infected': True,
            'alert_on_detection': True,
            'scan_archives': True,
            'scan_email': True,
            'exclude_paths': self.get_approved_exclusions()
        }
        
        self.av_engine.apply_configuration(config)
        
        # Schedule scans
        self.schedule_scans()
        
        # Enable centralized logging
        self.av_engine.configure_logging({
            'destination': 'siem',
            'level': 'verbose',
            'include_scan_results': True
        })
        
        return config
```

### Requirement 6: Secure Development

```python
class SecureDevelopmentLifecycle:
    def __init__(self):
        self.security_requirements = self.load_security_requirements()
        self.code_review_checklist = self.load_review_checklist()
        
    def secure_development_process(self, project):
        """Implement secure SDLC for PCI compliance"""
        
        phases = {
            'requirements': self.security_requirements_phase(project),
            'design': self.threat_modeling_phase(project),
            'implementation': self.secure_coding_phase(project),
            'testing': self.security_testing_phase(project),
            'deployment': self.secure_deployment_phase(project),
            'maintenance': self.ongoing_security_phase(project)
        }
        
        return phases
    
    def secure_coding_phase(self, project):
        """Enforce secure coding practices"""
        
        practices = [
            self.input_validation(),
            self.output_encoding(),
            self.authentication_controls(),
            self.session_management(),
            self.error_handling(),
            self.cryptography_standards(),
            self.logging_standards()
        ]
        
        # Automated security checks
        for file in project.source_files:
            self.run_static_analysis(file)
            self.check_dependencies(file)
            self.scan_secrets(file)
        
        return practices
```

### Requirement 7-9: Access Control

```python
class PCIAccessControl:
    def __init__(self):
        self.access_model = 'need_to_know'
        self.authentication_factors = 2  # Minimum MFA
        
    def implement_access_control(self):
        """Implement PCI access control requirements"""
        
        controls = {
            'requirement_7': self.restrict_by_business_need(),
            'requirement_8': self.unique_user_identification(),
            'requirement_9': self.physical_access_controls()
        }
        
        return controls
    
    def restrict_by_business_need(self):
        """Requirement 7: Restrict access by business need-to-know"""
        
        access_matrix = {
            'cardholder_data': {
                'roles': ['payment_processor', 'pci_admin'],
                'justification_required': True,
                'time_limited': True,
                'audit_level': 'detailed'
            },
            'payment_systems': {
                'roles': ['payment_engineer', 'pci_admin'],
                'approval_required': True,
                'privileged_monitoring': True
            },
            'cryptographic_keys': {
                'roles': ['key_custodian'],
                'dual_control': True,
                'split_knowledge': True
            }
        }
        
        return access_matrix
    
    def unique_user_identification(self):
        """Requirement 8: Unique ID for each person with access"""
        
        return {
            'user_id_format': 'FIRSTNAME.LASTNAME',
            'password_policy': {
                'minimum_length': 12,
                'complexity': 'high',
                'history': 4,
                'lockout_attempts': 6,
                'lockout_duration': 30,
                'expiry_days': 90
            },
            'mfa_required': True,
            'mfa_methods': ['hardware_token', 'authenticator_app'],
            'session_timeout': 15,
            'concurrent_sessions': 1
        }
```

### Requirement 10: Logging and Monitoring

```python
class PCILogging:
    def __init__(self):
        self.log_retention = timedelta(days=365)  # 1 year minimum
        self.required_events = [
            'user_access_to_cardholder_data',
            'actions_by_privileged_users',
            'access_to_audit_logs',
            'invalid_logical_access_attempts',
            'use_of_identification_mechanisms',
            'initialization_of_audit_logs',
            'creation_and_deletion_of_system_objects'
        ]
        
    def configure_logging(self):
        """Configure PCI-compliant logging"""
        
        log_config = {
            'format': {
                'timestamp': 'ISO8601',
                'user_id': 'required',
                'event_type': 'required',
                'source_ip': 'required',
                'result': 'required',
                'affected_resource': 'required',
                'details': 'structured_json'
            },
            'destinations': [
                {'type': 'siem', 'protocol': 'syslog', 'encryption': True},
                {'type': 'archive', 'location': 's3', 'encryption': True},
                {'type': 'realtime', 'system': 'elasticsearch'}
            ],
            'integrity': {
                'hash_algorithm': 'SHA256',
                'chain_verification': True,
                'tamper_evident': True
            },
            'time_sync': {
                'ntp_servers': ['time1.google.com', 'time2.google.com'],
                'sync_interval': 3600,
                'max_drift': 500  # milliseconds
            }
        }
        
        return log_config
    
    def monitor_logs(self):
        """Real-time log monitoring for security events"""
        
        monitoring_rules = [
            {
                'name': 'Failed Authentication Spike',
                'condition': 'failed_auth_count > 10 in 5 minutes',
                'action': 'alert_security',
                'severity': 'high'
            },
            {
                'name': 'Unauthorized CDE Access',
                'condition': 'access_to_cde by unauthorized_user',
                'action': 'block_and_alert',
                'severity': 'critical'
            },
            {
                'name': 'Audit Log Tampering',
                'condition': 'audit_log_modification',
                'action': 'immediate_investigation',
                'severity': 'critical'
            }
        ]
        
        return monitoring_rules
```

### Requirement 11: Security Testing

```python
class PCISecurityTesting:
    def __init__(self):
        self.scan_frequency = {
            'external_vulnerability': 'quarterly',
            'internal_vulnerability': 'quarterly',
            'penetration_test': 'annual',
            'segmentation_test': 'semi_annual',
            'waf_test': 'post_change'
        }
        
    def vulnerability_scanning_program(self):
        """Implement ASV scanning program"""
        
        scanning_config = {
            'asv_vendor': 'approved_scanning_vendor',
            'scan_scope': self.identify_external_ips(),
            'scan_frequency': 'quarterly',
            'rescan_policy': 'until_clean',
            'failing_conditions': {
                'cvss_score': 4.0,
                'severity': 'medium'
            },
            'report_retention': '3 years'
        }
        
        return scanning_config
    
    def penetration_testing(self):
        """Annual penetration testing requirements"""
        
        pen_test_scope = {
            'network_layer': {
                'external': True,
                'internal': True,
                'segmentation': True,
                'wireless': True
            },
            'application_layer': {
                'web_applications': True,
                'apis': True,
                'mobile_apps': True
            },
            'social_engineering': {
                'phishing': True,
                'physical': False
            },
            'methodology': 'OWASP + NIST',
            'remediation_timeline': '30 days for critical'
        }
        
        return pen_test_scope
```

### Requirement 12: Security Policy

```python
class PCISecurityPolicy:
    def __init__(self):
        self.policy_templates = self.load_pci_templates()
        self.review_frequency = 'annual'
        
    def generate_security_policy(self):
        """Generate comprehensive PCI security policy"""
        
        policy = {
            'information_security_policy': {
                'scope': 'All personnel handling cardholder data',
                'objectives': [
                    'Protect cardholder data',
                    'Maintain secure systems',
                    'Ensure compliance with PCI-DSS'
                ],
                'responsibilities': self.define_security_roles(),
                'enforcement': 'Violations result in disciplinary action'
            },
            'acceptable_use_policy': self.generate_aup(),
            'incident_response_policy': self.generate_irp(),
            'vendor_management_policy': self.generate_vmp(),
            'training_requirements': {
                'initial': 'Upon hire',
                'annual': 'Required for all',
                'role_specific': self.define_role_training()
            }
        }
        
        return policy
```

---

## Continuous Compliance Monitoring

### PCI Compliance Dashboard

```python
class PCIComplianceDashboard:
    def __init__(self):
        self.requirements = list(range(1, 13))  # PCI Requirements 1-12
        
    def generate_dashboard(self):
        """Generate PCI compliance dashboard"""
        
        dashboard = {
            'compliance_level': self.calculate_compliance_level(),
            'scan_results': {
                'last_external_scan': self.get_last_scan('external'),
                'last_internal_scan': self.get_last_scan('internal'),
                'vulnerabilities': self.count_vulnerabilities(),
                'next_scan_due': self.calculate_next_scan()
            },
            'access_control': {
                'privileged_users': self.count_privileged_users(),
                'cde_access_reviews': self.get_access_review_status(),
                'mfa_compliance': self.check_mfa_compliance()
            },
            'logging': {
                'log_collection_rate': self.calculate_log_collection_rate(),
                'retention_compliance': self.check_retention_compliance(),
                'fim_alerts': self.get_fim_alerts()
            },
            'action_items': self.get_remediation_tasks()
        }
        
        return dashboard
```

### Automated Compliance Validation

```bash
#!/bin/bash
# pci-compliance-check.sh

echo "=== PCI-DSS Compliance Check ==="
date

# Network segmentation test
echo "Testing network segmentation..."
python3 scripts/test_segmentation.py --scope cde

# Vulnerability scan
echo "Running internal vulnerability scan..."
python3 scripts/internal_vuln_scan.py --pci-mode

# Configuration audit
echo "Auditing system configurations..."
python3 scripts/config_audit.py --standard pci-dss

# Access control review
echo "Reviewing access controls..."
python3 scripts/access_review.py --environment cde

# Log integrity check
echo "Verifying log integrity..."
python3 scripts/verify_logs.py --retention-check

# Generate compliance report
python3 scripts/generate_pci_report.py --format pdf --attestation

echo "=== Compliance Check Complete ==="
```

---

## Self-Assessment Questionnaire (SAQ) Support

```python
class SAQGenerator:
    def __init__(self, saq_type='SAQ-D'):
        self.saq_type = saq_type
        self.responses = {}
        
    def generate_saq_d(self):
        """Generate SAQ-D responses with evidence"""
        
        for requirement in range(1, 13):
            self.responses[f'Requirement {requirement}'] = {
                'status': self.assess_requirement(requirement),
                'evidence': self.collect_evidence(requirement),
                'compensating_controls': self.identify_compensating_controls(requirement),
                'notes': self.generate_notes(requirement)
            }
        
        return {
            'saq_type': self.saq_type,
            'assessment_date': datetime.now(),
            'responses': self.responses,
            'attestation': self.generate_attestation()
        }
```

---

*This PCI-DSS compliance framework ensures secure handling of payment card data throughout the Ubiquity Harpoon platform with comprehensive controls and continuous monitoring.*