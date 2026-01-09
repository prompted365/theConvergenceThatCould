# GDPR Compliance Guide
*Ubiquity Harpoon Data Protection Framework*

---

## Overview

This guide ensures Ubiquity Harpoon meets all requirements of the General Data Protection Regulation (GDPR) for protecting personal data of EU residents.

## GDPR Principles

### 1. Lawfulness, Fairness and Transparency
Personal data must be processed lawfully, fairly and transparently

### 2. Purpose Limitation
Collected for specified, explicit and legitimate purposes

### 3. Data Minimization
Adequate, relevant and limited to what is necessary

### 4. Accuracy
Accurate and kept up to date

### 5. Storage Limitation
Kept no longer than necessary

### 6. Integrity and Confidentiality
Processed securely with appropriate protection

### 7. Accountability
Demonstrate compliance with all principles

---

## Technical Implementation

### Privacy by Design

```python
class GDPRPrivacyEngine:
    def __init__(self):
        self.data_minimization = True
        self.default_privacy = 'maximum'
        self.consent_required = True
        
    def process_personal_data(self, data, purpose, legal_basis):
        """Process data with GDPR compliance"""
        
        # Verify legal basis
        if not self.verify_legal_basis(legal_basis, purpose):
            raise GDPRViolation("No valid legal basis for processing")
        
        # Minimize data
        minimized_data = self.minimize_data(data, purpose)
        
        # Apply pseudonymization
        protected_data = self.pseudonymize(minimized_data)
        
        # Log processing activity
        self.log_processing_activity({
            'timestamp': datetime.now(),
            'purpose': purpose,
            'legal_basis': legal_basis,
            'data_categories': self.categorize_data(minimized_data),
            'retention_period': self.calculate_retention(purpose)
        })
        
        return protected_data
    
    def minimize_data(self, data, purpose):
        """Remove unnecessary data fields"""
        
        required_fields = self.get_required_fields(purpose)
        minimized = {}
        
        for field, value in data.items():
            if field in required_fields:
                minimized[field] = value
            else:
                self.log_field_removal(field, purpose)
        
        return minimized
```

### Consent Management

```python
class ConsentManager:
    def __init__(self):
        self.consent_store = ConsentDatabase()
        self.purposes = self.load_processing_purposes()
        
    def request_consent(self, data_subject, purposes):
        """Request explicit consent from data subject"""
        
        consent_request = {
            'id': str(uuid.uuid4()),
            'data_subject': data_subject,
            'purposes': purposes,
            'requested_at': datetime.now(),
            'language': data_subject.preferred_language,
            'version': self.get_consent_version()
        }
        
        # Generate granular consent options
        options = self.generate_consent_options(purposes)
        
        # Present clear information
        consent_form = self.generate_consent_form(
            data_subject,
            options,
            include_withdrawal_info=True
        )
        
        return consent_request, consent_form
    
    def record_consent(self, consent_response):
        """Record consent with full audit trail"""
        
        consent_record = {
            'id': str(uuid.uuid4()),
            'data_subject_id': consent_response.data_subject_id,
            'purposes_consented': consent_response.accepted_purposes,
            'purposes_rejected': consent_response.rejected_purposes,
            'timestamp': datetime.now(),
            'ip_address': consent_response.ip_address,
            'user_agent': consent_response.user_agent,
            'consent_text_version': consent_response.version,
            'withdrawal_method': 'api/v1/consent/withdraw'
        }
        
        # Store immutably
        self.consent_store.store_consent(consent_record)
        
        # Update processing permissions
        self.update_processing_permissions(consent_record)
        
        return consent_record
    
    def withdraw_consent(self, data_subject_id, purposes=None):
        """Process consent withdrawal"""
        
        if purposes is None:
            # Withdraw all consent
            purposes = self.get_all_consented_purposes(data_subject_id)
        
        withdrawal = {
            'data_subject_id': data_subject_id,
            'purposes_withdrawn': purposes,
            'timestamp': datetime.now(),
            'effective_immediately': True
        }
        
        # Stop processing immediately
        self.halt_processing(data_subject_id, purposes)
        
        # Record withdrawal
        self.consent_store.record_withdrawal(withdrawal)
        
        # Trigger data deletion if required
        self.evaluate_deletion_requirement(data_subject_id, purposes)
        
        return withdrawal
```

### Data Subject Rights

#### Right to Access (Article 15)

```python
class DataSubjectRights:
    def __init__(self):
        self.response_deadline = timedelta(days=30)
        
    async def handle_access_request(self, request):
        """Handle data subject access request"""
        
        # Verify identity
        if not await self.verify_identity(request.data_subject):
            return self.request_additional_verification(request)
        
        # Collect all personal data
        personal_data = await self.collect_personal_data(
            request.data_subject_id
        )
        
        # Generate comprehensive report
        report = {
            'request_id': request.id,
            'data_subject': request.data_subject_id,
            'generated_at': datetime.now(),
            'categories_of_data': self.categorize_collected_data(personal_data),
            'processing_purposes': self.get_processing_purposes(personal_data),
            'recipients': self.get_data_recipients(personal_data),
            'retention_periods': self.get_retention_periods(personal_data),
            'data_sources': self.get_data_sources(personal_data),
            'automated_decisions': self.get_automated_decisions(personal_data),
            'international_transfers': self.get_transfers(personal_data),
            'personal_data': personal_data
        }
        
        # Provide in portable format
        return self.generate_portable_report(report)
```

#### Right to Erasure (Article 17)

```python
class DataErasure:
    def __init__(self):
        self.erasure_methods = {
            'soft_delete': self.soft_delete,
            'anonymization': self.anonymize,
            'physical_deletion': self.physical_delete
        }
        
    async def process_erasure_request(self, request):
        """Process right to be forgotten request"""
        
        # Check if erasure is required
        assessment = self.assess_erasure_requirement(request)
        
        if assessment.has_legal_obligation:
            return ErasureResponse(
                status='rejected',
                reason='Legal obligation to retain data',
                retention_period=assessment.required_retention
            )
        
        # Determine erasure scope
        scope = self.determine_erasure_scope(request)
        
        # Execute erasure
        results = []
        for system, data_categories in scope.items():
            result = await self.erase_from_system(
                system,
                request.data_subject_id,
                data_categories
            )
            results.append(result)
        
        # Verify erasure
        verification = await self.verify_erasure(request.data_subject_id)
        
        # Generate certificate
        certificate = self.generate_erasure_certificate({
            'request': request,
            'results': results,
            'verification': verification,
            'timestamp': datetime.now()
        })
        
        return certificate
    
    async def anonymize(self, data_subject_id):
        """Anonymize data instead of deletion"""
        
        # Get all personal data
        personal_data = await self.get_all_personal_data(data_subject_id)
        
        # Apply k-anonymity
        anonymized = self.apply_k_anonymity(personal_data, k=5)
        
        # Remove direct identifiers
        anonymized = self.remove_identifiers(anonymized)
        
        # Verify re-identification risk
        risk_score = self.assess_reidentification_risk(anonymized)
        if risk_score > 0.05:  # 5% threshold
            # Apply additional protection
            anonymized = self.apply_differential_privacy(anonymized)
        
        return anonymized
```

#### Right to Data Portability (Article 20)

```python
class DataPortability:
    def __init__(self):
        self.supported_formats = ['json', 'xml', 'csv']
        
    async def export_personal_data(self, data_subject_id, format='json'):
        """Export data in portable format"""
        
        # Collect data provided by subject
        provided_data = await self.get_provided_data(data_subject_id)
        
        # Collect observed data
        observed_data = await self.get_observed_data(data_subject_id)
        
        # Structure for portability
        portable_data = {
            'export_metadata': {
                'data_subject_id': data_subject_id,
                'export_date': datetime.now().isoformat(),
                'format': format,
                'version': '1.0'
            },
            'provided_data': provided_data,
            'observed_data': observed_data,
            'data_categories': self.categorize_data(provided_data, observed_data)
        }
        
        # Convert to requested format
        if format == 'json':
            return json.dumps(portable_data, indent=2)
        elif format == 'xml':
            return self.convert_to_xml(portable_data)
        elif format == 'csv':
            return self.convert_to_csv(portable_data)
```

### Data Protection Impact Assessment (DPIA)

```python
class DPIAProcessor:
    def __init__(self):
        self.high_risk_criteria = [
            'systematic_monitoring',
            'sensitive_data_large_scale',
            'automated_decision_making',
            'innovative_technology',
            'profiling',
            'biometric_data',
            'genetic_data',
            'data_combination',
            'vulnerable_subjects',
            'cross_border_transfer'
        ]
        
    def assess_processing_activity(self, activity):
        """Determine if DPIA is required"""
        
        risk_score = 0
        triggered_criteria = []
        
        for criterion in self.high_risk_criteria:
            if self.check_criterion(activity, criterion):
                risk_score += self.get_criterion_weight(criterion)
                triggered_criteria.append(criterion)
        
        return {
            'dpia_required': risk_score >= 2,  # Two or more criteria
            'risk_score': risk_score,
            'triggered_criteria': triggered_criteria,
            'recommendation': self.generate_recommendation(risk_score)
        }
    
    def conduct_dpia(self, processing_activity):
        """Conduct comprehensive DPIA"""
        
        dpia = {
            'id': str(uuid.uuid4()),
            'activity': processing_activity,
            'conducted_date': datetime.now(),
            'sections': {}
        }
        
        # 1. Describe processing
        dpia['sections']['description'] = self.describe_processing(processing_activity)
        
        # 2. Assess necessity and proportionality
        dpia['sections']['necessity'] = self.assess_necessity(processing_activity)
        
        # 3. Identify risks
        dpia['sections']['risks'] = self.identify_risks(processing_activity)
        
        # 4. Mitigation measures
        dpia['sections']['mitigations'] = self.design_mitigations(
            dpia['sections']['risks']
        )
        
        # 5. Residual risk
        dpia['sections']['residual_risk'] = self.calculate_residual_risk(
            dpia['sections']['risks'],
            dpia['sections']['mitigations']
        )
        
        # 6. Consultation requirement
        dpia['consult_dpa'] = dpia['sections']['residual_risk']['level'] == 'high'
        
        return dpia
```

### International Data Transfers

```python
class InternationalTransfers:
    def __init__(self):
        self.adequacy_decisions = [
            'andorra', 'argentina', 'canada', 'faroe_islands',
            'guernsey', 'israel', 'isle_of_man', 'japan',
            'jersey', 'new_zealand', 'switzerland', 'uruguay',
            'south_korea', 'united_kingdom'
        ]
        
    def assess_transfer(self, destination_country, data_categories):
        """Assess international data transfer compliance"""
        
        assessment = {
            'destination': destination_country,
            'data_categories': data_categories,
            'transfer_mechanism': None,
            'additional_safeguards': []
        }
        
        # Check adequacy decision
        if destination_country.lower() in self.adequacy_decisions:
            assessment['transfer_mechanism'] = 'adequacy_decision'
            assessment['compliant'] = True
            return assessment
        
        # Evaluate other mechanisms
        if self.has_binding_corporate_rules():
            assessment['transfer_mechanism'] = 'bcr'
        elif self.has_standard_contractual_clauses(destination_country):
            assessment['transfer_mechanism'] = 'scc'
        else:
            # Check exceptions
            assessment['transfer_mechanism'] = self.check_exceptions(data_categories)
        
        # Additional safeguards
        assessment['additional_safeguards'] = self.determine_safeguards(
            destination_country,
            data_categories
        )
        
        assessment['compliant'] = assessment['transfer_mechanism'] is not None
        
        return assessment
    
    def implement_transfer_safeguards(self, transfer):
        """Implement required safeguards for transfer"""
        
        safeguards = []
        
        # Technical measures
        safeguards.append(self.implement_encryption(transfer))
        safeguards.append(self.implement_pseudonymization(transfer))
        
        # Contractual measures
        safeguards.append(self.generate_transfer_agreement(transfer))
        
        # Organizational measures
        safeguards.append(self.implement_access_controls(transfer))
        safeguards.append(self.setup_monitoring(transfer))
        
        return safeguards
```

### Breach Notification

```python
class GDPRBreachHandler:
    def __init__(self):
        self.dpa_notification_deadline = timedelta(hours=72)
        self.high_risk_threshold = 0.7
        
    async def handle_breach(self, incident):
        """Handle potential GDPR breach"""
        
        # Assess if personal data breach
        if not self.involves_personal_data(incident):
            return self.log_non_breach(incident)
        
        breach = {
            'id': str(uuid.uuid4()),
            'incident': incident,
            'detected_at': datetime.now(),
            'notification_deadline': datetime.now() + self.dpa_notification_deadline
        }
        
        # Risk assessment
        risk_assessment = await self.assess_breach_risk(incident)
        breach['risk_assessment'] = risk_assessment
        
        # DPA notification
        if self.requires_dpa_notification(risk_assessment):
            breach['dpa_notification'] = await self.notify_dpa(breach)
        
        # Individual notification
        if risk_assessment['risk_to_individuals'] >= self.high_risk_threshold:
            breach['individual_notifications'] = await self.notify_individuals(breach)
        
        # Document decision
        breach['documentation'] = self.document_breach_handling(breach)
        
        return breach
    
    async def notify_dpa(self, breach):
        """Notify Data Protection Authority"""
        
        notification = {
            'breach_id': breach['id'],
            'notification_time': datetime.now(),
            'nature_of_breach': self.describe_breach_nature(breach),
            'categories_affected': self.identify_data_categories(breach),
            'approximate_individuals': self.estimate_affected_individuals(breach),
            'likely_consequences': self.assess_consequences(breach),
            'measures_taken': self.describe_measures(breach),
            'dpo_contact': self.get_dpo_contact()
        }
        
        # Send to appropriate DPA
        response = await self.send_to_dpa(notification)
        
        return {
            'notification': notification,
            'response': response,
            'submitted_at': datetime.now()
        }
```

---

## Compliance Monitoring

### GDPR Compliance Dashboard

```python
class GDPRComplianceDashboard:
    def __init__(self):
        self.metrics = [
            'consent_rates',
            'request_response_times',
            'data_minimization_score',
            'transfer_compliance',
            'breach_response_times',
            'dpia_coverage'
        ]
        
    def generate_dashboard(self):
        """Generate GDPR compliance dashboard"""
        
        return {
            'overall_compliance': self.calculate_overall_compliance(),
            'consent_management': {
                'active_consents': self.count_active_consents(),
                'withdrawal_rate': self.calculate_withdrawal_rate(),
                'granularity_score': self.assess_consent_granularity()
            },
            'data_subject_requests': {
                'pending': self.count_pending_requests(),
                'average_response_time': self.calculate_avg_response_time(),
                'request_types': self.analyze_request_types()
            },
            'data_protection': {
                'encryption_coverage': self.check_encryption_coverage(),
                'pseudonymization_rate': self.calculate_pseudonymization_rate(),
                'retention_compliance': self.check_retention_compliance()
            },
            'international_transfers': {
                'active_transfers': self.count_active_transfers(),
                'mechanism_breakdown': self.analyze_transfer_mechanisms(),
                'safeguard_implementation': self.check_safeguards()
            },
            'breach_readiness': {
                'mock_drill_results': self.get_drill_results(),
                'notification_capability': self.test_notification_systems(),
                'documentation_quality': self.assess_documentation()
            }
        }
```

### Records of Processing Activities (Article 30)

```python
class ProcessingActivityRecord:
    def __init__(self):
        self.record = {
            'controller': {
                'name': 'Ubiquity Harpoon',
                'contact': 'privacy@ubiquity-harpoon.ai',
                'representative': None,  # If outside EU
                'dpo': 'dpo@ubiquity-harpoon.ai'
            },
            'processing_activities': []
        }
        
    def add_processing_activity(self, activity):
        """Add processing activity to record"""
        
        record_entry = {
            'id': str(uuid.uuid4()),
            'name': activity['name'],
            'purposes': activity['purposes'],
            'legal_basis': activity['legal_basis'],
            'data_categories': activity['data_categories'],
            'data_subjects': activity['data_subjects'],
            'recipients': activity.get('recipients', []),
            'international_transfers': activity.get('transfers', []),
            'retention_period': activity['retention_period'],
            'security_measures': activity['security_measures'],
            'dpia_required': activity.get('dpia_required', False),
            'last_updated': datetime.now()
        }
        
        self.record['processing_activities'].append(record_entry)
        
        # Generate report for DPA
        return self.generate_article_30_report()
    
    def generate_article_30_report(self):
        """Generate Article 30 compliance report"""
        
        return {
            'generated_at': datetime.now(),
            'controller_info': self.record['controller'],
            'total_activities': len(self.record['processing_activities']),
            'activities': self.record['processing_activities'],
            'high_risk_activities': [
                a for a in self.record['processing_activities'] 
                if a.get('dpia_required')
            ],
            'international_transfers': [
                a for a in self.record['processing_activities']
                if a.get('international_transfers')
            ]
        }
```

---

## Privacy Engineering Tools

### Automated Privacy Compliance Scanner

```bash
#!/bin/bash
# gdpr-compliance-scan.sh

echo "=== GDPR Compliance Scanner ==="
date

# Check consent mechanisms
echo "Checking consent implementations..."
python3 scripts/scan_consent_flows.py

# Verify data minimization
echo "Analyzing data collection practices..."
python3 scripts/check_data_minimization.py

# Test data subject rights
echo "Testing data subject request handling..."
python3 scripts/test_dsr_endpoints.py

# Check encryption
echo "Verifying encryption standards..."
python3 scripts/verify_gdpr_encryption.py

# International transfer audit
echo "Auditing international transfers..."
python3 scripts/audit_transfers.py

# Generate report
python3 scripts/generate_gdpr_report.py --format html --output reports/gdpr-compliance.html

echo "=== Scan Complete ==="
```

---

*This GDPR compliance framework ensures comprehensive protection of personal data with automated monitoring and full support for data subject rights.*