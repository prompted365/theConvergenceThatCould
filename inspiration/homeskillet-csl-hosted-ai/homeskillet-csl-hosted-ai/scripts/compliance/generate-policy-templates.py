#!/usr/bin/env python3
"""
Ubiquity Harpoon Policy Template Generator
Generates compliance policy templates for various frameworks
"""

import json
import yaml
import argparse
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any
import jinja2


class PolicyTemplateGenerator:
    """Generate policy templates for compliance frameworks"""
    
    def __init__(self, output_dir: str = "policies/templates"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.jinja_env = jinja2.Environment(
            loader=jinja2.DictLoader(self.get_base_templates())
        )
        
    def get_base_templates(self) -> Dict[str, str]:
        """Define base policy templates"""
        return {
            'base_policy': '''
# {{ policy_name }}

**Version:** {{ version }}  
**Effective Date:** {{ effective_date }}  
**Last Review:** {{ last_review }}  
**Next Review:** {{ next_review }}  
**Owner:** {{ owner }}  
**Approved By:** {{ approved_by }}  

## 1. Purpose

{{ purpose }}

## 2. Scope

{{ scope }}

## 3. Definitions

{{ definitions }}

## 4. Policy Statements

{{ policy_statements }}

## 5. Roles and Responsibilities

{{ responsibilities }}

## 6. Procedures

{{ procedures }}

## 7. Compliance and Enforcement

{{ compliance }}

## 8. Related Documents

{{ related_documents }}

## 9. Revision History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
{{ revision_history }}

---
*This policy is proprietary and confidential to Ubiquity Harpoon.*
''',
            'security_controls': '''
### {{ control_name }}

**Control Objective:** {{ objective }}

**Implementation:**
{{ implementation }}

**Monitoring:**
{{ monitoring }}

**Evidence:**
{{ evidence }}
'''
        }
    
    def generate_information_security_policy(self) -> Dict[str, Any]:
        """Generate Information Security Policy template"""
        
        policy_data = {
            'policy_name': 'Information Security Policy',
            'version': '1.0',
            'effective_date': datetime.now().strftime('%Y-%m-%d'),
            'last_review': datetime.now().strftime('%Y-%m-%d'),
            'next_review': (datetime.now().replace(year=datetime.now().year + 1)).strftime('%Y-%m-%d'),
            'owner': 'Chief Information Security Officer',
            'approved_by': 'CEO',
            'purpose': '''
The purpose of this Information Security Policy is to:
- Establish a framework for protecting Ubiquity Harpoon's information assets
- Ensure compliance with applicable laws, regulations, and contractual obligations
- Define security responsibilities across the organization
- Minimize risk to an acceptable level
- Enable secure business operations
''',
            'scope': '''
This policy applies to:
- All employees, contractors, consultants, and third parties
- All information systems, applications, and infrastructure
- All forms of information (electronic, physical, verbal)
- All locations where business is conducted
- All devices used for business purposes
''',
            'definitions': '''
- **Information Asset**: Any data, system, or resource that has value to the organization
- **Confidential Information**: Information that must be protected from unauthorized disclosure
- **Security Incident**: Any event that compromises the confidentiality, integrity, or availability of information
- **Risk**: The potential for loss or damage when a threat exploits a vulnerability
''',
            'policy_statements': self.generate_security_policy_statements(),
            'responsibilities': self.generate_security_responsibilities(),
            'procedures': self.generate_security_procedures(),
            'compliance': '''
### Compliance Measurement
- Monthly security metrics review
- Quarterly compliance assessments
- Annual security audits
- Continuous monitoring of security controls

### Enforcement
- Violations will be investigated
- Disciplinary action up to termination
- Legal action where appropriate
- Mandatory remedial training
''',
            'related_documents': '''
- Acceptable Use Policy
- Access Control Policy
- Incident Response Policy
- Business Continuity Policy
- Data Classification Policy
''',
            'revision_history': '| 1.0 | ' + datetime.now().strftime('%Y-%m-%d') + ' | Initial version | Security Team |'
        }
        
        return policy_data
    
    def generate_security_policy_statements(self) -> str:
        """Generate security policy statements"""
        
        statements = [
            "### 4.1 Asset Management",
            "- All information assets must be identified and classified",
            "- Asset owners must be designated for all critical assets",
            "- Assets must be handled according to their classification",
            "- Asset inventory must be maintained and reviewed quarterly",
            "",
            "### 4.2 Access Control",
            "- Access must be granted on a need-to-know basis",
            "- Principle of least privilege must be enforced",
            "- Multi-factor authentication required for all systems",
            "- Access reviews conducted quarterly",
            "- Immediate revocation upon termination",
            "",
            "### 4.3 Cryptography",
            "- Encryption required for data at rest and in transit",
            "- Approved encryption algorithms only",
            "- Key management procedures must be followed",
            "- Annual cryptographic control review",
            "",
            "### 4.4 Physical Security",
            "- Physical access controls for all facilities",
            "- Visitor management procedures required",
            "- Clean desk policy enforced",
            "- Equipment disposal procedures mandatory",
            "",
            "### 4.5 Operations Security",
            "- Change management process required",
            "- Vulnerability management program active",
            "- Logging and monitoring continuous",
            "- Backup and recovery procedures tested",
            "",
            "### 4.6 Incident Response",
            "- All incidents reported immediately",
            "- Incident response team activated within 1 hour",
            "- Evidence preservation required",
            "- Lessons learned conducted",
            "",
            "### 4.7 Compliance",
            "- Regulatory requirements identified and tracked",
            "- Compliance assessments conducted",
            "- Audit findings remediated promptly",
            "- Continuous improvement implemented"
        ]
        
        return '\n'.join(statements)
    
    def generate_security_responsibilities(self) -> str:
        """Generate RACI matrix for security responsibilities"""
        
        return '''
| Role | Responsibility | Accountability |
|------|---------------|----------------|
| **CEO** | Ultimate accountability for security | Approve policies and budgets |
| **CISO** | Security program management | Implement and maintain ISMS |
| **CTO** | Technical security implementation | Secure architecture and systems |
| **Employees** | Follow security policies | Report incidents and violations |
| **HR** | Security awareness training | Onboarding/offboarding processes |
| **Legal** | Regulatory compliance | Contract and legal reviews |
| **IT** | Operational security | System administration and monitoring |
| **Managers** | Team compliance | Enforce policies within teams |
'''
    
    def generate_security_procedures(self) -> str:
        """Generate security procedures"""
        
        return '''
### 6.1 Risk Assessment Procedure
1. Identify information assets
2. Assess threats and vulnerabilities  
3. Calculate risk levels
4. Determine risk treatment
5. Implement controls
6. Monitor effectiveness

### 6.2 Access Request Procedure
1. Submit access request via ticketing system
2. Manager approval required
3. Security team review for privileged access
4. Provisioning within 24 hours
5. Quarterly access review

### 6.3 Incident Response Procedure
1. Detect and report incident
2. Containment actions
3. Investigation and analysis
4. Eradication and recovery
5. Post-incident review
6. Lessons learned documentation

### 6.4 Security Training Procedure
1. Initial security awareness training
2. Annual refresher training
3. Role-specific training
4. Phishing simulation exercises
5. Training completion tracking
'''
    
    def generate_data_protection_policy(self) -> Dict[str, Any]:
        """Generate Data Protection Policy template"""
        
        policy_data = {
            'policy_name': 'Data Protection Policy',
            'version': '1.0',
            'effective_date': datetime.now().strftime('%Y-%m-%d'),
            'last_review': datetime.now().strftime('%Y-%m-%d'),
            'next_review': (datetime.now().replace(year=datetime.now().year + 1)).strftime('%Y-%m-%d'),
            'owner': 'Data Protection Officer',
            'approved_by': 'CEO',
            'purpose': '''
This Data Protection Policy establishes:
- Framework for protecting personal and sensitive data
- Compliance with GDPR, CCPA, and other privacy regulations
- Data subject rights and procedures
- Data handling standards throughout lifecycle
''',
            'scope': '''
This policy covers:
- All personal data processed by Ubiquity Harpoon
- All processing activities and systems
- All employees and third parties handling data
- All jurisdictions where we operate
''',
            'definitions': '''
- **Personal Data**: Any information relating to an identified or identifiable person
- **Processing**: Any operation performed on personal data
- **Data Subject**: The individual whose personal data is processed
- **Controller**: Entity determining purposes and means of processing
- **Processor**: Entity processing data on behalf of controller
''',
            'policy_statements': self.generate_data_protection_statements(),
            'responsibilities': self.generate_data_protection_responsibilities(),
            'procedures': self.generate_data_protection_procedures(),
            'compliance': '''
### Privacy Rights
- Right to access
- Right to rectification  
- Right to erasure
- Right to portability
- Right to object
- Right to restrict processing

### Breach Notification
- Internal notification within 24 hours
- Regulatory notification within 72 hours
- Data subject notification without undue delay
''',
            'related_documents': '''
- Privacy Notice
- Cookie Policy
- Data Retention Policy
- Third-Party Data Sharing Policy
- Data Breach Response Plan
''',
            'revision_history': '| 1.0 | ' + datetime.now().strftime('%Y-%m-%d') + ' | Initial version | DPO |'
        }
        
        return policy_data
    
    def generate_data_protection_statements(self) -> str:
        """Generate data protection policy statements"""
        
        return '''
### 4.1 Data Protection Principles
- Lawfulness, fairness, and transparency
- Purpose limitation
- Data minimization
- Accuracy
- Storage limitation
- Integrity and confidentiality
- Accountability

### 4.2 Lawful Basis
- Consent must be freely given, specific, informed, and unambiguous
- Legitimate interests assessed and documented
- Contractual necessity clearly established
- Legal obligations identified

### 4.3 Data Minimization
- Collect only what is necessary
- Regularly review data holdings
- Delete when no longer needed
- Anonymize where possible

### 4.4 Data Security
- Encryption for sensitive data
- Access controls implemented
- Regular security assessments
- Incident response procedures

### 4.5 International Transfers
- Adequacy decisions respected
- Standard contractual clauses used
- Supplementary measures implemented
- Transfer impact assessments conducted
'''
    
    def generate_data_protection_responsibilities(self) -> str:
        """Generate data protection RACI matrix"""
        
        return '''
| Role | Responsibility |
|------|---------------|
| **Data Protection Officer** | Oversight of data protection program |
| **Data Controllers** | Determine purposes and means of processing |
| **Data Processors** | Process data according to instructions |
| **Privacy Champions** | Department-level privacy advocacy |
| **All Employees** | Handle data according to policy |
| **IT Security** | Implement technical safeguards |
| **Legal** | Ensure regulatory compliance |
| **HR** | Employee data protection |
'''
    
    def generate_data_protection_procedures(self) -> str:
        """Generate data protection procedures"""
        
        return '''
### 6.1 Privacy Impact Assessment
1. Identify processing activity
2. Assess necessity and proportionality
3. Identify and assess risks
4. Identify measures to mitigate risks
5. Document and get approval
6. Integrate outcomes into project

### 6.2 Data Subject Request Handling
1. Receive and log request
2. Verify identity
3. Assess request validity
4. Gather relevant data
5. Review for exemptions
6. Respond within 30 days

### 6.3 Consent Management
1. Design clear consent mechanisms
2. Record consent details
3. Enable easy withdrawal
4. Regular consent reviews
5. Update when purposes change

### 6.4 Data Breach Response
1. Contain the breach
2. Assess the risk
3. Notify authorities if required
4. Notify data subjects if high risk
5. Document all actions
6. Review and improve
'''
    
    def generate_acceptable_use_policy(self) -> Dict[str, Any]:
        """Generate Acceptable Use Policy template"""
        
        policy_data = {
            'policy_name': 'Acceptable Use Policy',
            'version': '1.0',
            'effective_date': datetime.now().strftime('%Y-%m-%d'),
            'last_review': datetime.now().strftime('%Y-%m-%d'),
            'next_review': (datetime.now().replace(year=datetime.now().year + 1)).strftime('%Y-%m-%d'),
            'owner': 'Chief Information Officer',
            'approved_by': 'CEO',
            'purpose': '''
This Acceptable Use Policy:
- Defines acceptable use of Ubiquity Harpoon IT resources
- Protects employees and the organization
- Ensures compliance with laws and regulations
- Maintains system security and performance
''',
            'scope': '''
This policy applies to:
- All users of Ubiquity Harpoon IT resources
- All devices connecting to our network
- Personal devices used for work (BYOD)
- Cloud services and applications
''',
            'definitions': '''
- **IT Resources**: All computing devices, networks, applications, and data
- **User**: Any person authorized to access IT resources
- **Personal Use**: Non-business related activities
- **Malicious Activity**: Actions intended to harm systems or data
''',
            'policy_statements': self.generate_acceptable_use_statements(),
            'responsibilities': '''
| Role | Responsibility |
|------|---------------|
| **Users** | Comply with this policy |
| **Managers** | Ensure team compliance |
| **IT Department** | Monitor and enforce policy |
| **Security Team** | Investigate violations |
| **HR** | Handle disciplinary actions |
''',
            'procedures': self.generate_acceptable_use_procedures(),
            'compliance': '''
### Monitoring
- Network activity monitored
- Email and internet usage logged
- Security tools detect violations
- Regular compliance audits

### Violations
- Immediate access suspension
- Investigation conducted
- Disciplinary action taken
- Legal action if warranted
''',
            'related_documents': '''
- Information Security Policy
- Code of Conduct
- BYOD Policy
- Social Media Policy
''',
            'revision_history': '| 1.0 | ' + datetime.now().strftime('%Y-%m-%d') + ' | Initial version | IT Team |'
        }
        
        return policy_data
    
    def generate_acceptable_use_statements(self) -> str:
        """Generate acceptable use policy statements"""
        
        return '''
### 4.1 Acceptable Use
- Business purposes primarily
- Limited personal use allowed
- Professional conduct required
- Resource conservation expected
- Security measures followed

### 4.2 Unacceptable Use
- Illegal activities prohibited
- Harassment or discrimination
- Unauthorized access attempts
- Malware introduction
- Copyright infringement
- Excessive personal use
- Bypassing security controls
- Unauthorized software installation

### 4.3 Email and Communications
- Professional communication required
- No spam or chain letters
- Confidential data protection
- Appropriate distribution lists
- Email retention compliance

### 4.4 Internet Usage
- Business-appropriate sites only
- No inappropriate content
- Bandwidth conservation
- Download restrictions apply
- Cloud storage approved only

### 4.5 Device Security
- Password protection mandatory
- Encryption required
- Updates installed promptly
- Antivirus active always
- Physical security maintained

### 4.6 Data Handling
- Classification followed
- Encryption used appropriately  
- Sharing restrictions observed
- Retention policies followed
- Disposal procedures used
'''
    
    def generate_acceptable_use_procedures(self) -> str:
        """Generate acceptable use procedures"""
        
        return '''
### 6.1 Account Management
1. Request access through IT
2. Manager approval required
3. Acknowledgment of policy
4. Account provisioning
5. Regular reviews conducted

### 6.2 BYOD Enrollment
1. Device registration required
2. Security software installed
3. Compliance scan performed
4. MDM enrollment completed
5. Agreement signed

### 6.3 Incident Reporting
1. Report suspicious activity
2. Preserve evidence
3. Cooperate with investigation
4. Learn from incidents
5. Apply improvements

### 6.4 Software Requests
1. Submit request to IT
2. Business justification provided
3. Security review conducted
4. License compliance verified
5. Installation scheduled
'''
    
    def save_policy(self, policy_data: Dict[str, Any], filename: str):
        """Save policy to file"""
        
        template = self.jinja_env.get_template('base_policy')
        rendered = template.render(**policy_data)
        
        output_path = self.output_dir / filename
        with open(output_path, 'w') as f:
            f.write(rendered)
        
        print(f"Generated policy: {output_path}")
    
    def generate_all_policies(self):
        """Generate all policy templates"""
        
        policies = [
            (self.generate_information_security_policy(), "information_security_policy.md"),
            (self.generate_data_protection_policy(), "data_protection_policy.md"),
            (self.generate_acceptable_use_policy(), "acceptable_use_policy.md")
        ]
        
        for policy_data, filename in policies:
            self.save_policy(policy_data, filename)
        
        # Generate policy index
        self.generate_policy_index()
    
    def generate_policy_index(self):
        """Generate index of all policies"""
        
        index_content = '''
# Ubiquity Harpoon Policy Library

## Core Policies

### Security Policies
- [Information Security Policy](./information_security_policy.md)
- [Access Control Policy](./access_control_policy.md)
- [Cryptography Policy](./cryptography_policy.md)
- [Network Security Policy](./network_security_policy.md)

### Data Policies  
- [Data Protection Policy](./data_protection_policy.md)
- [Data Classification Policy](./data_classification_policy.md)
- [Data Retention Policy](./data_retention_policy.md)
- [Data Breach Response Policy](./data_breach_response_policy.md)

### Operational Policies
- [Acceptable Use Policy](./acceptable_use_policy.md)
- [Change Management Policy](./change_management_policy.md)
- [Incident Response Policy](./incident_response_policy.md)
- [Business Continuity Policy](./business_continuity_policy.md)

### Compliance Policies
- [Compliance Management Policy](./compliance_management_policy.md)
- [Third-Party Risk Policy](./third_party_risk_policy.md)
- [Audit Policy](./audit_policy.md)
- [Record Management Policy](./record_management_policy.md)

### HR Policies
- [Code of Conduct](./code_of_conduct.md)
- [Security Awareness Training Policy](./security_training_policy.md)
- [Background Check Policy](./background_check_policy.md)
- [Termination Policy](./termination_policy.md)

## Policy Management

### Review Schedule
All policies reviewed annually or upon:
- Major incidents
- Regulatory changes
- Organizational changes
- Technology changes

### Approval Matrix
| Policy Type | Approver |
|-------------|----------|
| Enterprise | CEO |
| Security | CISO |
| Privacy | DPO |
| HR | CHRO |
| IT | CIO |

### Distribution
- Employee portal
- New hire onboarding
- Annual acknowledgment
- Update notifications

---
*Last Updated: ''' + datetime.now().strftime('%Y-%m-%d') + '*'
        
        index_path = self.output_dir / "index.md"
        with open(index_path, 'w') as f:
            f.write(index_content)
        
        print(f"Generated policy index: {index_path}")


def main():
    parser = argparse.ArgumentParser(
        description='Generate compliance policy templates'
    )
    parser.add_argument(
        '--output-dir',
        default='policies/templates',
        help='Output directory for policies'
    )
    parser.add_argument(
        '--format',
        choices=['markdown', 'html', 'pdf'],
        default='markdown',
        help='Output format'
    )
    
    args = parser.parse_args()
    
    generator = PolicyTemplateGenerator(args.output_dir)
    generator.generate_all_policies()
    
    print("\nPolicy template generation complete!")
    print(f"Policies saved to: {args.output_dir}")


if __name__ == "__main__":
    main()
