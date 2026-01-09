#!/usr/bin/env python3
"""
Ubiquity Harpoon Compliance Scanner
Automated compliance checking across all frameworks
"""

import asyncio
import json
import yaml
import subprocess
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Any, Optional
import hashlib
import boto3
from kubernetes import client, config
import redis
import psycopg2
from cryptography.fernet import Fernet
import logging
from dataclasses import dataclass
from enum import Enum

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ComplianceFramework(Enum):
    SOC2 = "soc2"
    HIPAA = "hipaa"
    GDPR = "gdpr"
    PCI_DSS = "pci_dss"
    ISO_27001 = "iso_27001"
    NIST = "nist"
    FEDRAMP = "fedramp"


@dataclass
class ComplianceCheck:
    id: str
    framework: ComplianceFramework
    category: str
    description: str
    severity: str  # critical, high, medium, low
    automated: bool
    check_function: Optional[callable] = None


@dataclass
class ComplianceResult:
    check: ComplianceCheck
    status: str  # pass, fail, warning, not_applicable
    evidence: Dict[str, Any]
    findings: List[str]
    remediation: Optional[str] = None
    timestamp: datetime = None

    def __post_init__(self):
        if self.timestamp is None:
            self.timestamp = datetime.utcnow()


class ComplianceScanner:
    """Main compliance scanning engine"""
    
    def __init__(self, config_path: str = "config/compliance.yaml"):
        self.config = self._load_config(config_path)
        self.checks = self._load_compliance_checks()
        self.k8s_client = self._init_k8s_client()
        self.redis_client = redis.Redis(
            host=self.config['redis']['host'],
            port=self.config['redis']['port'],
            decode_responses=True
        )
        
    def _load_config(self, config_path: str) -> Dict:
        """Load scanner configuration"""
        with open(config_path, 'r') as f:
            return yaml.safe_load(f)
    
    def _init_k8s_client(self):
        """Initialize Kubernetes client"""
        try:
            config.load_incluster_config()
        except:
            config.load_kube_config()
        return client.ApiClient()
    
    def _load_compliance_checks(self) -> List[ComplianceCheck]:
        """Load all compliance checks"""
        checks = []
        
        # SOC 2 Checks
        checks.extend([
            ComplianceCheck(
                id="SOC2-CC5.1",
                framework=ComplianceFramework.SOC2,
                category="Access Control",
                description="Logical access controls implemented",
                severity="critical",
                automated=True,
                check_function=self.check_access_controls
            ),
            ComplianceCheck(
                id="SOC2-CC6.1",
                framework=ComplianceFramework.SOC2,
                category="System Operations",
                description="Vulnerability management process",
                severity="high",
                automated=True,
                check_function=self.check_vulnerability_management
            ),
            ComplianceCheck(
                id="SOC2-CC7.1",
                framework=ComplianceFramework.SOC2,
                category="Change Management",
                description="Change control process implemented",
                severity="high",
                automated=True,
                check_function=self.check_change_management
            ),
            ComplianceCheck(
                id="SOC2-A1.1",
                framework=ComplianceFramework.SOC2,
                category="Availability",
                description="System availability monitoring",
                severity="high",
                automated=True,
                check_function=self.check_availability_monitoring
            )
        ])
        
        # HIPAA Checks
        checks.extend([
            ComplianceCheck(
                id="HIPAA-164.312(a)",
                framework=ComplianceFramework.HIPAA,
                category="Access Control",
                description="Unique user identification and automatic logoff",
                severity="critical",
                automated=True,
                check_function=self.check_hipaa_access_control
            ),
            ComplianceCheck(
                id="HIPAA-164.312(b)",
                framework=ComplianceFramework.HIPAA,
                category="Audit Controls",
                description="Audit logs for PHI access",
                severity="critical",
                automated=True,
                check_function=self.check_hipaa_audit_logs
            ),
            ComplianceCheck(
                id="HIPAA-164.312(c)",
                framework=ComplianceFramework.HIPAA,
                category="Integrity",
                description="PHI integrity controls",
                severity="high",
                automated=True,
                check_function=self.check_hipaa_integrity
            ),
            ComplianceCheck(
                id="HIPAA-164.312(e)",
                framework=ComplianceFramework.HIPAA,
                category="Transmission Security",
                description="Encryption in transit",
                severity="critical",
                automated=True,
                check_function=self.check_transmission_security
            )
        ])
        
        # GDPR Checks
        checks.extend([
            ComplianceCheck(
                id="GDPR-Art32",
                framework=ComplianceFramework.GDPR,
                category="Security",
                description="Appropriate technical measures",
                severity="high",
                automated=True,
                check_function=self.check_gdpr_security
            ),
            ComplianceCheck(
                id="GDPR-Art33",
                framework=ComplianceFramework.GDPR,
                category="Breach Notification",
                description="72-hour breach notification capability",
                severity="high",
                automated=True,
                check_function=self.check_breach_notification
            ),
            ComplianceCheck(
                id="GDPR-Art35",
                framework=ComplianceFramework.GDPR,
                category="Privacy Impact",
                description="DPIA for high-risk processing",
                severity="medium",
                automated=False,
                check_function=None
            )
        ])
        
        return checks
    
    async def scan_all(self, frameworks: Optional[List[ComplianceFramework]] = None) -> Dict[str, List[ComplianceResult]]:
        """Run all compliance scans"""
        
        if frameworks is None:
            frameworks = list(ComplianceFramework)
        
        results = {}
        
        for framework in frameworks:
            logger.info(f"Scanning {framework.value} compliance...")
            framework_checks = [c for c in self.checks if c.framework == framework]
            framework_results = []
            
            for check in framework_checks:
                if check.automated and check.check_function:
                    try:
                        result = await check.check_function(check)
                        framework_results.append(result)
                    except Exception as e:
                        logger.error(f"Error running check {check.id}: {e}")
                        framework_results.append(ComplianceResult(
                            check=check,
                            status="fail",
                            evidence={},
                            findings=[f"Check failed with error: {str(e)}"],
                            remediation="Investigate and fix the error"
                        ))
                else:
                    framework_results.append(ComplianceResult(
                        check=check,
                        status="not_applicable",
                        evidence={},
                        findings=["Manual check required"],
                        remediation="Perform manual verification"
                    ))
            
            results[framework.value] = framework_results
        
        return results
    
    async def check_access_controls(self, check: ComplianceCheck) -> ComplianceResult:
        """SOC2 CC5.1 - Check access controls"""
        findings = []
        evidence = {}
        
        # Check MFA enforcement
        mfa_status = await self._check_mfa_enforcement()
        evidence['mfa_enforcement'] = mfa_status
        if not mfa_status['enforced']:
            findings.append("MFA not enforced for all users")
        
        # Check password policy
        password_policy = await self._check_password_policy()
        evidence['password_policy'] = password_policy
        if password_policy['min_length'] < 12:
            findings.append("Password minimum length below 12 characters")
        
        # Check role-based access
        rbac_status = await self._check_rbac()
        evidence['rbac'] = rbac_status
        if not rbac_status['properly_configured']:
            findings.append("RBAC not properly configured")
        
        # Check privileged access
        privileged_access = await self._check_privileged_access()
        evidence['privileged_access'] = privileged_access
        if privileged_access['without_approval'] > 0:
            findings.append(f"{privileged_access['without_approval']} privileged accesses without approval")
        
        status = "pass" if len(findings) == 0 else "fail"
        
        return ComplianceResult(
            check=check,
            status=status,
            evidence=evidence,
            findings=findings,
            remediation="Review and update access control policies" if findings else None
        )
    
    async def check_vulnerability_management(self, check: ComplianceCheck) -> ComplianceResult:
        """SOC2 CC6.1 - Check vulnerability management"""
        findings = []
        evidence = {}
        
        # Check for recent vulnerability scans
        scan_results = await self._get_vulnerability_scan_results()
        evidence['last_scan'] = scan_results['last_scan_date']
        
        days_since_scan = (datetime.utcnow() - scan_results['last_scan_date']).days
        if days_since_scan > 7:
            findings.append(f"No vulnerability scan in {days_since_scan} days")
        
        # Check for unpatched vulnerabilities
        evidence['vulnerabilities'] = {
            'critical': scan_results['critical_count'],
            'high': scan_results['high_count'],
            'medium': scan_results['medium_count'],
            'low': scan_results['low_count']
        }
        
        if scan_results['critical_count'] > 0:
            findings.append(f"{scan_results['critical_count']} critical vulnerabilities unpatched")
        
        if scan_results['high_count'] > 5:
            findings.append(f"{scan_results['high_count']} high vulnerabilities unpatched")
        
        # Check patch management
        patch_status = await self._check_patch_management()
        evidence['patch_compliance'] = patch_status
        
        if patch_status['systems_needing_patches'] > 0:
            findings.append(f"{patch_status['systems_needing_patches']} systems need patches")
        
        status = "fail" if scan_results['critical_count'] > 0 else (
            "warning" if findings else "pass"
        )
        
        return ComplianceResult(
            check=check,
            status=status,
            evidence=evidence,
            findings=findings,
            remediation="Apply critical patches immediately" if status == "fail" else None
        )
    
    async def check_hipaa_access_control(self, check: ComplianceCheck) -> ComplianceResult:
        """HIPAA 164.312(a) - Access control checks"""
        findings = []
        evidence = {}
        
        # Check unique user identification
        user_id_check = await self._check_unique_user_ids()
        evidence['unique_ids'] = user_id_check
        if not user_id_check['all_unique']:
            findings.append("Non-unique user identifiers found")
        
        # Check automatic logoff
        logoff_check = await self._check_automatic_logoff()
        evidence['automatic_logoff'] = logoff_check
        if logoff_check['timeout_minutes'] > 15:
            findings.append(f"Session timeout {logoff_check['timeout_minutes']} minutes exceeds HIPAA requirement of 15")
        
        # Check encryption
        encryption_check = await self._check_phi_encryption()
        evidence['encryption'] = encryption_check
        if not encryption_check['at_rest_encrypted']:
            findings.append("PHI not encrypted at rest")
        if not encryption_check['in_transit_encrypted']:
            findings.append("PHI not encrypted in transit")
        
        status = "pass" if len(findings) == 0 else "fail"
        
        return ComplianceResult(
            check=check,
            status=status,
            evidence=evidence,
            findings=findings,
            remediation="Update access controls to meet HIPAA requirements" if findings else None
        )
    
    async def check_hipaa_audit_logs(self, check: ComplianceCheck) -> ComplianceResult:
        """HIPAA 164.312(b) - Audit log checks"""
        findings = []
        evidence = {}
        
        # Check if audit logging is enabled
        audit_config = await self._check_audit_configuration()
        evidence['audit_enabled'] = audit_config['enabled']
        
        if not audit_config['enabled']:
            findings.append("Audit logging not enabled")
            return ComplianceResult(
                check=check,
                status="fail",
                evidence=evidence,
                findings=findings,
                remediation="Enable comprehensive audit logging"
            )
        
        # Check audit log retention
        evidence['retention_days'] = audit_config['retention_days']
        if audit_config['retention_days'] < 2190:  # 6 years
            findings.append(f"Audit retention {audit_config['retention_days']} days less than HIPAA requirement of 6 years")
        
        # Check audit log integrity
        integrity_check = await self._check_audit_integrity()
        evidence['integrity'] = integrity_check
        if not integrity_check['tamper_evident']:
            findings.append("Audit logs not tamper-evident")
        
        # Check PHI access logging
        phi_logging = await self._check_phi_access_logging()
        evidence['phi_access_logged'] = phi_logging['percentage']
        if phi_logging['percentage'] < 100:
            findings.append(f"Only {phi_logging['percentage']}% of PHI access is logged")
        
        status = "pass" if len(findings) == 0 else "fail"
        
        return ComplianceResult(
            check=check,
            status=status,
            evidence=evidence,
            findings=findings,
            remediation="Enhance audit logging to meet HIPAA requirements" if findings else None
        )
    
    async def check_gdpr_security(self, check: ComplianceCheck) -> ComplianceResult:
        """GDPR Article 32 - Security measures"""
        findings = []
        evidence = {}
        
        # Check pseudonymization
        pseudo_check = await self._check_pseudonymization()
        evidence['pseudonymization'] = pseudo_check
        if not pseudo_check['implemented']:
            findings.append("Personal data not pseudonymized")
        
        # Check encryption
        encryption = await self._check_gdpr_encryption()
        evidence['encryption'] = encryption
        if not encryption['strong_encryption']:
            findings.append("Encryption does not meet GDPR standards")
        
        # Check resilience
        resilience = await self._check_system_resilience()
        evidence['resilience'] = resilience
        if resilience['rpo_hours'] > 24:
            findings.append(f"RPO of {resilience['rpo_hours']} hours may not meet GDPR requirements")
        
        # Check security testing
        testing = await self._check_security_testing()
        evidence['security_testing'] = testing
        if testing['days_since_pentest'] > 365:
            findings.append("Annual penetration testing overdue")
        
        status = "pass" if len(findings) == 0 else ("warning" if len(findings) < 2 else "fail")
        
        return ComplianceResult(
            check=check,
            status=status,
            evidence=evidence,
            findings=findings,
            remediation="Implement additional security measures for GDPR compliance" if findings else None
        )
    
    # Helper methods for checks
    async def _check_mfa_enforcement(self) -> Dict[str, Any]:
        """Check MFA enforcement status"""
        # Query identity provider
        users_total = 100  # Placeholder
        users_with_mfa = 98  # Placeholder
        
        return {
            'enforced': users_with_mfa == users_total,
            'coverage_percentage': (users_with_mfa / users_total) * 100,
            'users_without_mfa': users_total - users_with_mfa
        }
    
    async def _check_password_policy(self) -> Dict[str, Any]:
        """Check password policy configuration"""
        # Query password policy settings
        return {
            'min_length': 14,
            'complexity_required': True,
            'rotation_days': 90,
            'history_count': 12,
            'lockout_threshold': 5
        }
    
    async def _check_rbac(self) -> Dict[str, Any]:
        """Check RBAC configuration"""
        v1 = client.CoreV1Api()
        rbac_v1 = client.RbacAuthorizationV1Api()
        
        # Get all roles and bindings
        roles = rbac_v1.list_cluster_role()
        bindings = rbac_v1.list_cluster_role_binding()
        
        # Check for overly permissive roles
        overly_permissive = []
        for role in roles.items:
            if role.rules:
                for rule in role.rules:
                    if '*' in rule.verbs and '*' in rule.resources:
                        overly_permissive.append(role.metadata.name)
        
        return {
            'properly_configured': len(overly_permissive) == 0,
            'total_roles': len(roles.items),
            'total_bindings': len(bindings.items),
            'overly_permissive_roles': overly_permissive
        }
    
    async def _get_vulnerability_scan_results(self) -> Dict[str, Any]:
        """Get latest vulnerability scan results"""
        # This would integrate with your vulnerability scanning tool
        # For now, return mock data
        return {
            'last_scan_date': datetime.utcnow() - timedelta(days=3),
            'critical_count': 0,
            'high_count': 3,
            'medium_count': 15,
            'low_count': 42,
            'scan_coverage': 98.5
        }
    
    def generate_compliance_report(self, results: Dict[str, List[ComplianceResult]], 
                                 output_format: str = 'json') -> str:
        """Generate compliance report in various formats"""
        
        report_data = {
            'scan_date': datetime.utcnow().isoformat(),
            'scanner_version': '1.0.0',
            'summary': self._generate_summary(results),
            'details': {}
        }
        
        # Process results by framework
        for framework, framework_results in results.items():
            framework_summary = {
                'total_checks': len(framework_results),
                'passed': len([r for r in framework_results if r.status == 'pass']),
                'failed': len([r for r in framework_results if r.status == 'fail']),
                'warnings': len([r for r in framework_results if r.status == 'warning']),
                'not_applicable': len([r for r in framework_results if r.status == 'not_applicable']),
                'compliance_percentage': 0,
                'critical_findings': [],
                'checks': []
            }
            
            # Calculate compliance percentage
            applicable_checks = [r for r in framework_results if r.status != 'not_applicable']
            if applicable_checks:
                passed_checks = [r for r in applicable_checks if r.status == 'pass']
                framework_summary['compliance_percentage'] = (len(passed_checks) / len(applicable_checks)) * 100
            
            # Extract critical findings
            for result in framework_results:
                if result.status == 'fail' and result.check.severity == 'critical':
                    framework_summary['critical_findings'].append({
                        'check_id': result.check.id,
                        'description': result.check.description,
                        'findings': result.findings
                    })
                
                # Add check details
                framework_summary['checks'].append({
                    'id': result.check.id,
                    'category': result.check.category,
                    'description': result.check.description,
                    'severity': result.check.severity,
                    'status': result.status,
                    'findings': result.findings,
                    'evidence': result.evidence,
                    'remediation': result.remediation,
                    'timestamp': result.timestamp.isoformat()
                })
            
            report_data['details'][framework] = framework_summary
        
        if output_format == 'json':
            return json.dumps(report_data, indent=2, default=str)
        elif output_format == 'yaml':
            return yaml.dump(report_data, default_flow_style=False)
        elif output_format == 'html':
            return self._generate_html_report(report_data)
        else:
            raise ValueError(f"Unsupported output format: {output_format}")
    
    def _generate_summary(self, results: Dict[str, List[ComplianceResult]]) -> Dict[str, Any]:
        """Generate overall summary statistics"""
        total_checks = 0
        total_passed = 0
        total_failed = 0
        total_warnings = 0
        critical_failures = 0
        
        for framework_results in results.values():
            for result in framework_results:
                if result.status != 'not_applicable':
                    total_checks += 1
                    if result.status == 'pass':
                        total_passed += 1
                    elif result.status == 'fail':
                        total_failed += 1
                        if result.check.severity == 'critical':
                            critical_failures += 1
                    elif result.status == 'warning':
                        total_warnings += 1
        
        overall_compliance = (total_passed / total_checks * 100) if total_checks > 0 else 0
        
        return {
            'total_checks_run': total_checks,
            'passed': total_passed,
            'failed': total_failed,
            'warnings': total_warnings,
            'critical_failures': critical_failures,
            'overall_compliance_percentage': round(overall_compliance, 2),
            'risk_level': self._calculate_risk_level(overall_compliance, critical_failures)
        }
    
    def _calculate_risk_level(self, compliance_percentage: float, critical_failures: int) -> str:
        """Calculate overall risk level"""
        if critical_failures > 0:
            return "CRITICAL"
        elif compliance_percentage >= 95:
            return "LOW"
        elif compliance_percentage >= 80:
            return "MEDIUM"
        else:
            return "HIGH"
    
    def _generate_html_report(self, report_data: Dict[str, Any]) -> str:
        """Generate HTML compliance report"""
        html = f"""
<!DOCTYPE html>
<html>
<head>
    <title>Ubiquity Harpoon Compliance Report</title>
    <style>
        body {{ font-family: Arial, sans-serif; margin: 20px; }}
        h1, h2, h3 {{ color: #333; }}
        .summary {{ background: #f0f0f0; padding: 15px; border-radius: 5px; margin: 20px 0; }}
        .critical {{ color: #d32f2f; font-weight: bold; }}
        .high {{ color: #f57c00; }}
        .medium {{ color: #fbc02d; }}
        .low {{ color: #388e3c; }}
        .pass {{ color: #4caf50; }}
        .fail {{ color: #f44336; }}
        .warning {{ color: #ff9800; }}
        table {{ border-collapse: collapse; width: 100%; margin: 20px 0; }}
        th, td {{ border: 1px solid #ddd; padding: 8px; text-align: left; }}
        th {{ background-color: #f2f2f2; }}
        .progress-bar {{ width: 100%; height: 20px; background-color: #f0f0f0; border-radius: 10px; }}
        .progress {{ height: 100%; background-color: #4caf50; border-radius: 10px; }}
    </style>
</head>
<body>
    <h1>Ubiquity Harpoon Compliance Report</h1>
    <p>Generated: {report_data['scan_date']}</p>
    
    <div class="summary">
        <h2>Executive Summary</h2>
        <p>Overall Compliance: <strong>{report_data['summary']['overall_compliance_percentage']}%</strong></p>
        <div class="progress-bar">
            <div class="progress" style="width: {report_data['summary']['overall_compliance_percentage']}%"></div>
        </div>
        <p>Risk Level: <span class="{report_data['summary']['risk_level'].lower()}">{report_data['summary']['risk_level']}</span></p>
        <p>Total Checks: {report_data['summary']['total_checks_run']}</p>
        <p>Passed: <span class="pass">{report_data['summary']['passed']}</span> | 
           Failed: <span class="fail">{report_data['summary']['failed']}</span> | 
           Warnings: <span class="warning">{report_data['summary']['warnings']}</span></p>
        {self._generate_critical_findings_html(report_data)}
    </div>
    
    {self._generate_framework_details_html(report_data)}
    
</body>
</html>
"""
        return html
    
    def _generate_critical_findings_html(self, report_data: Dict[str, Any]) -> str:
        """Generate HTML for critical findings"""
        if report_data['summary']['critical_failures'] == 0:
            return ""
        
        html = '<h3 class="critical">Critical Findings Requiring Immediate Attention</h3><ul>'
        
        for framework, details in report_data['details'].items():
            for finding in details['critical_findings']:
                html += f"""
                <li>
                    <strong>{finding['check_id']}</strong>: {finding['description']}
                    <ul>
                """
                for issue in finding['findings']:
                    html += f"<li>{issue}</li>"
                html += "</ul></li>"
        
        html += "</ul>"
        return html
    
    def _generate_framework_details_html(self, report_data: Dict[str, Any]) -> str:
        """Generate HTML for framework-specific details"""
        html = ""
        
        for framework, details in report_data['details'].items():
            html += f"""
            <h2>{framework.upper()} Compliance</h2>
            <p>Compliance Level: <strong>{details['compliance_percentage']:.1f}%</strong></p>
            <table>
                <tr>
                    <th>Check ID</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Findings</th>
                </tr>
            """
            
            for check in details['checks']:
                status_class = check['status']
                severity_class = check['severity']
                
                findings_html = "<ul>"
                for finding in check['findings']:
                    findings_html += f"<li>{finding}</li>"
                findings_html += "</ul>" if check['findings'] else "None"
                
                html += f"""
                <tr>
                    <td>{check['id']}</td>
                    <td>{check['category']}</td>
                    <td>{check['description']}</td>
                    <td class="{severity_class}">{check['severity'].upper()}</td>
                    <td class="{status_class}">{check['status'].upper()}</td>
                    <td>{findings_html}</td>
                </tr>
                """
            
            html += "</table>"
        
        return html


async def main():
    """Main function to run compliance scans"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity Harpoon Compliance Scanner')
    parser.add_argument('--frameworks', nargs='+', 
                       choices=[f.value for f in ComplianceFramework],
                       help='Frameworks to scan')
    parser.add_argument('--output', choices=['json', 'yaml', 'html'], 
                       default='json', help='Output format')
    parser.add_argument('--output-file', help='Output file path')
    parser.add_argument('--config', default='config/compliance.yaml',
                       help='Configuration file path')
    
    args = parser.parse_args()
    
    # Initialize scanner
    scanner = ComplianceScanner(config_path=args.config)
    
    # Determine which frameworks to scan
    frameworks = None
    if args.frameworks:
        frameworks = [ComplianceFramework(f) for f in args.frameworks]
    
    # Run scans
    logger.info("Starting compliance scans...")
    results = await scanner.scan_all(frameworks)
    
    # Generate report
    logger.info("Generating compliance report...")
    report = scanner.generate_compliance_report(results, output_format=args.output)
    
    # Output report
    if args.output_file:
        with open(args.output_file, 'w') as f:
            f.write(report)
        logger.info(f"Report saved to {args.output_file}")
    else:
        print(report)
    
    # Check if any critical failures
    critical_failures = sum(
        1 for framework_results in results.values()
        for result in framework_results
        if result.status == 'fail' and result.check.severity == 'critical'
    )
    
    if critical_failures > 0:
        logger.error(f"Found {critical_failures} critical compliance failures!")
        exit(1)
    else:
        logger.info("Compliance scan completed successfully")


if __name__ == "__main__":
    asyncio.run(main())