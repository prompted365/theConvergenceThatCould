#!/usr/bin/env python3
"""
Ubiquity Harpoon Audit Trail Generator
Automated generation of tamper-evident audit trails for compliance
"""

import asyncio
import json
import hashlib
import time
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, asdict
from enum import Enum
import redis
import boto3
import psycopg2
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.backends import default_backend
import aiohttp
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class AuditEventType(Enum):
    # Access events
    LOGIN = "user.login"
    LOGOUT = "user.logout"
    ACCESS_GRANTED = "access.granted"
    ACCESS_DENIED = "access.denied"
    PRIVILEGE_ESCALATION = "privilege.escalation"
    
    # Data events
    DATA_READ = "data.read"
    DATA_WRITE = "data.write"
    DATA_DELETE = "data.delete"
    DATA_EXPORT = "data.export"
    PHI_ACCESS = "phi.access"
    PII_ACCESS = "pii.access"
    
    # System events
    CONFIGURATION_CHANGE = "config.change"
    SECURITY_POLICY_UPDATE = "security.policy.update"
    SOFTWARE_DEPLOYMENT = "software.deployment"
    SYSTEM_STARTUP = "system.startup"
    SYSTEM_SHUTDOWN = "system.shutdown"
    
    # Compliance events
    AUDIT_LOG_ACCESS = "audit.log.access"
    COMPLIANCE_CHECK = "compliance.check"
    POLICY_VIOLATION = "policy.violation"
    EVIDENCE_COLLECTION = "evidence.collection"
    
    # Security events
    AUTHENTICATION_FAILURE = "auth.failure"
    AUTHORIZATION_FAILURE = "authz.failure"
    SUSPICIOUS_ACTIVITY = "security.suspicious"
    SECURITY_ALERT = "security.alert"


@dataclass
class AuditEvent:
    """Immutable audit event record"""
    event_id: str
    timestamp: str
    event_type: AuditEventType
    user_id: Optional[str]
    session_id: Optional[str]
    ip_address: Optional[str]
    user_agent: Optional[str]
    resource: Optional[str]
    action: str
    result: str  # success, failure, error
    details: Dict[str, Any]
    tags: List[str]
    compliance_frameworks: List[str]
    risk_score: float
    hash_previous: str
    hash_current: Optional[str] = None
    signature: Optional[str] = None


class AuditTrailGenerator:
    """Generate tamper-evident audit trails with compliance mapping"""
    
    def __init__(self, config_path: str = "config/audit.yaml"):
        self.config = self._load_config(config_path)
        self.redis_client = self._init_redis()
        self.s3_client = self._init_s3()
        self.db_conn = self._init_database()
        self.signing_key = self._load_signing_key()
        self.event_queue = asyncio.Queue()
        self.batch_size = self.config.get('batch_size', 100)
        self.flush_interval = self.config.get('flush_interval', 5)
        
    def _load_config(self, config_path: str) -> Dict:
        """Load configuration"""
        import yaml
        with open(config_path, 'r') as f:
            return yaml.safe_load(f)
    
    def _init_redis(self):
        """Initialize Redis connection for event queuing"""
        return redis.Redis(
            host=self.config['redis']['host'],
            port=self.config['redis']['port'],
            decode_responses=True,
            ssl=self.config['redis'].get('ssl', True)
        )
    
    def _init_s3(self):
        """Initialize S3 for long-term storage"""
        return boto3.client('s3',
            endpoint_url=self.config['s3'].get('endpoint_url'),
            aws_access_key_id=self.config['s3']['access_key'],
            aws_secret_access_key=self.config['s3']['secret_key']
        )
    
    def _init_database(self):
        """Initialize database connection for audit index"""
        return psycopg2.connect(
            host=self.config['database']['host'],
            port=self.config['database']['port'],
            database=self.config['database']['name'],
            user=self.config['database']['user'],
            password=self.config['database']['password'],
            sslmode='require'
        )
    
    def _load_signing_key(self):
        """Load private key for signing audit events"""
        key_path = self.config['signing']['key_path']
        with open(key_path, 'rb') as key_file:
            return serialization.load_pem_private_key(
                key_file.read(),
                password=None,
                backend=default_backend()
            )
    
    async def log_event(self,
                       event_type: AuditEventType,
                       action: str,
                       result: str,
                       resource: Optional[str] = None,
                       details: Optional[Dict[str, Any]] = None,
                       tags: Optional[List[str]] = None,
                       compliance_frameworks: Optional[List[str]] = None,
                       user_context: Optional[Dict[str, Any]] = None) -> str:
        """Log an audit event"""
        
        # Generate event ID
        event_id = self._generate_event_id()
        
        # Get user context
        if user_context is None:
            user_context = await self._get_user_context()
        
        # Calculate risk score
        risk_score = self._calculate_risk_score(event_type, result, details)
        
        # Get previous event hash
        previous_hash = await self._get_previous_hash()
        
        # Create event
        event = AuditEvent(
            event_id=event_id,
            timestamp=datetime.now(timezone.utc).isoformat(),
            event_type=event_type,
            user_id=user_context.get('user_id'),
            session_id=user_context.get('session_id'),
            ip_address=user_context.get('ip_address'),
            user_agent=user_context.get('user_agent'),
            resource=resource,
            action=action,
            result=result,
            details=details or {},
            tags=tags or [],
            compliance_frameworks=compliance_frameworks or self._infer_frameworks(event_type),
            risk_score=risk_score,
            hash_previous=previous_hash
        )
        
        # Calculate event hash
        event.hash_current = self._calculate_event_hash(event)
        
        # Sign event
        event.signature = self._sign_event(event)
        
        # Queue event for processing
        await self.event_queue.put(event)
        
        # Real-time alerting for high-risk events
        if risk_score > 0.8:
            await self._alert_security_team(event)
        
        return event_id
    
    def _generate_event_id(self) -> str:
        """Generate unique event ID"""
        import uuid
        return f"AUDIT-{uuid.uuid4().hex[:16].upper()}"
    
    async def _get_user_context(self) -> Dict[str, Any]:
        """Get current user context from request/session"""
        # This would integrate with your authentication system
        return {
            'user_id': 'current_user_id',
            'session_id': 'current_session_id',
            'ip_address': 'client_ip',
            'user_agent': 'user_agent_string'
        }
    
    def _calculate_risk_score(self, 
                            event_type: AuditEventType,
                            result: str,
                            details: Dict[str, Any]) -> float:
        """Calculate risk score for event"""
        
        base_scores = {
            AuditEventType.LOGIN: 0.1,
            AuditEventType.LOGOUT: 0.0,
            AuditEventType.ACCESS_DENIED: 0.4,
            AuditEventType.PRIVILEGE_ESCALATION: 0.7,
            AuditEventType.PHI_ACCESS: 0.5,
            AuditEventType.PII_ACCESS: 0.5,
            AuditEventType.DATA_DELETE: 0.6,
            AuditEventType.CONFIGURATION_CHANGE: 0.7,
            AuditEventType.POLICY_VIOLATION: 0.8,
            AuditEventType.AUTHENTICATION_FAILURE: 0.6,
            AuditEventType.SUSPICIOUS_ACTIVITY: 0.9
        }
        
        score = base_scores.get(event_type, 0.3)
        
        # Adjust based on result
        if result == 'failure':
            score += 0.2
        elif result == 'error':
            score += 0.1
        
        # Adjust based on details
        if details:
            if details.get('repeated_attempts', 0) > 3:
                score += 0.2
            if details.get('after_hours', False):
                score += 0.1
            if details.get('unusual_location', False):
                score += 0.2
        
        return min(score, 1.0)
    
    def _infer_frameworks(self, event_type: AuditEventType) -> List[str]:
        """Infer applicable compliance frameworks from event type"""
        
        framework_mappings = {
            AuditEventType.PHI_ACCESS: ['HIPAA'],
            AuditEventType.PII_ACCESS: ['GDPR', 'CCPA'],
            AuditEventType.LOGIN: ['SOC2', 'ISO27001'],
            AuditEventType.ACCESS_DENIED: ['SOC2', 'ISO27001'],
            AuditEventType.CONFIGURATION_CHANGE: ['SOC2', 'PCI-DSS'],
            AuditEventType.DATA_DELETE: ['GDPR', 'SOC2'],
            AuditEventType.POLICY_VIOLATION: ['SOC2', 'ISO27001', 'HIPAA']
        }
        
        return framework_mappings.get(event_type, ['SOC2'])
    
    async def _get_previous_hash(self) -> str:
        """Get hash of previous event for chain integrity"""
        
        # Try Redis first
        previous_hash = self.redis_client.get('audit:last_hash')
        if previous_hash:
            return previous_hash
        
        # Fallback to database
        with self.db_conn.cursor() as cursor:
            cursor.execute(
                "SELECT hash_current FROM audit_events ORDER BY timestamp DESC LIMIT 1"
            )
            result = cursor.fetchone()
            if result:
                return result[0]
        
        # Genesis block
        return "0" * 64
    
    def _calculate_event_hash(self, event: AuditEvent) -> str:
        """Calculate cryptographic hash of event"""
        
        # Create deterministic representation
        event_data = {
            'event_id': event.event_id,
            'timestamp': event.timestamp,
            'event_type': event.event_type.value,
            'user_id': event.user_id,
            'resource': event.resource,
            'action': event.action,
            'result': event.result,
            'details': json.dumps(event.details, sort_keys=True),
            'hash_previous': event.hash_previous
        }
        
        # Calculate SHA-256 hash
        event_string = json.dumps(event_data, sort_keys=True)
        return hashlib.sha256(event_string.encode()).hexdigest()
    
    def _sign_event(self, event: AuditEvent) -> str:
        """Sign event with private key"""
        
        # Sign the event hash
        signature = self.signing_key.sign(
            event.hash_current.encode(),
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH
            ),
            hashes.SHA256()
        )
        
        return signature.hex()
    
    async def _alert_security_team(self, event: AuditEvent):
        """Alert security team for high-risk events"""
        
        alert = {
            'event_id': event.event_id,
            'event_type': event.event_type.value,
            'risk_score': event.risk_score,
            'user_id': event.user_id,
            'details': event.details,
            'timestamp': event.timestamp
        }
        
        # Send to security monitoring system
        async with aiohttp.ClientSession() as session:
            await session.post(
                self.config['alerting']['webhook_url'],
                json=alert,
                headers={'Authorization': f"Bearer {self.config['alerting']['api_key']}"}
            )
        
        # Also log to security channel
        logger.warning(f"HIGH RISK EVENT: {event.event_id} - {event.event_type.value}")
    
    async def process_events(self):
        """Process queued events in batches"""
        
        while True:
            batch = []
            deadline = time.time() + self.flush_interval
            
            # Collect events for batch
            while len(batch) < self.batch_size and time.time() < deadline:
                try:
                    remaining_time = deadline - time.time()
                    if remaining_time > 0:
                        event = await asyncio.wait_for(
                            self.event_queue.get(),
                            timeout=remaining_time
                        )
                        batch.append(event)
                except asyncio.TimeoutError:
                    break
            
            if batch:
                await self._process_batch(batch)
    
    async def _process_batch(self, events: List[AuditEvent]):
        """Process a batch of audit events"""
        
        try:
            # Store in database
            await self._store_in_database(events)
            
            # Store in S3 for long-term archival
            await self._archive_to_s3(events)
            
            # Update Redis with latest hash
            if events:
                self.redis_client.set('audit:last_hash', events[-1].hash_current)
            
            # Update compliance metrics
            await self._update_compliance_metrics(events)
            
            logger.info(f"Processed {len(events)} audit events")
            
        except Exception as e:
            logger.error(f"Error processing audit batch: {e}")
            # Events remain in queue for retry
            for event in events:
                await self.event_queue.put(event)
    
    async def _store_in_database(self, events: List[AuditEvent]):
        """Store events in database"""
        
        with self.db_conn.cursor() as cursor:
            # Prepare batch insert
            values = []
            for event in events:
                values.append((
                    event.event_id,
                    event.timestamp,
                    event.event_type.value,
                    event.user_id,
                    event.session_id,
                    event.ip_address,
                    event.user_agent,
                    event.resource,
                    event.action,
                    event.result,
                    json.dumps(event.details),
                    event.tags,
                    event.compliance_frameworks,
                    event.risk_score,
                    event.hash_previous,
                    event.hash_current,
                    event.signature
                ))
            
            # Execute batch insert
            cursor.executemany("""
                INSERT INTO audit_events (
                    event_id, timestamp, event_type, user_id, session_id,
                    ip_address, user_agent, resource, action, result,
                    details, tags, compliance_frameworks, risk_score,
                    hash_previous, hash_current, signature
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, values)
            
            self.db_conn.commit()
    
    async def _archive_to_s3(self, events: List[AuditEvent]):
        """Archive events to S3"""
        
        # Group by date for organized storage
        events_by_date = {}
        for event in events:
            date = event.timestamp[:10]  # YYYY-MM-DD
            if date not in events_by_date:
                events_by_date[date] = []
            events_by_date[date].append(asdict(event))
        
        # Upload to S3
        for date, date_events in events_by_date.items():
            key = f"audit-trails/{date}/{datetime.now().isoformat()}-{len(date_events)}.json"
            
            self.s3_client.put_object(
                Bucket=self.config['s3']['bucket'],
                Key=key,
                Body=json.dumps(date_events, indent=2),
                ServerSideEncryption='AES256',
                Metadata={
                    'event_count': str(len(date_events)),
                    'date': date,
                    'frameworks': ','.join(set(
                        framework 
                        for event in date_events 
                        for framework in event.get('compliance_frameworks', [])
                    ))
                }
            )
    
    async def _update_compliance_metrics(self, events: List[AuditEvent]):
        """Update compliance metrics based on events"""
        
        metrics = {
            'total_events': len(events),
            'by_type': {},
            'by_framework': {},
            'by_risk_level': {
                'low': 0,
                'medium': 0,
                'high': 0,
                'critical': 0
            },
            'failures': 0,
            'violations': 0
        }
        
        for event in events:
            # Count by type
            event_type = event.event_type.value
            metrics['by_type'][event_type] = metrics['by_type'].get(event_type, 0) + 1
            
            # Count by framework
            for framework in event.compliance_frameworks:
                metrics['by_framework'][framework] = metrics['by_framework'].get(framework, 0) + 1
            
            # Count by risk level
            if event.risk_score < 0.3:
                metrics['by_risk_level']['low'] += 1
            elif event.risk_score < 0.6:
                metrics['by_risk_level']['medium'] += 1
            elif event.risk_score < 0.8:
                metrics['by_risk_level']['high'] += 1
            else:
                metrics['by_risk_level']['critical'] += 1
            
            # Count failures and violations
            if event.result == 'failure':
                metrics['failures'] += 1
            if event.event_type == AuditEventType.POLICY_VIOLATION:
                metrics['violations'] += 1
        
        # Update Redis metrics
        for key, value in metrics.items():
            if isinstance(value, dict):
                for subkey, subvalue in value.items():
                    self.redis_client.hincrby(f'audit:metrics:{key}', subkey, subvalue)
            else:
                self.redis_client.hincrby('audit:metrics', key, value)
    
    async def verify_integrity(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Verify audit trail integrity for date range"""
        
        verification_result = {
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat(),
            'total_events': 0,
            'valid_events': 0,
            'invalid_events': 0,
            'broken_chains': [],
            'invalid_signatures': [],
            'missing_events': []
        }
        
        with self.db_conn.cursor() as cursor:
            cursor.execute("""
                SELECT event_id, timestamp, hash_previous, hash_current, signature
                FROM audit_events
                WHERE timestamp >= %s AND timestamp <= %s
                ORDER BY timestamp
            """, (start_date, end_date))
            
            previous_hash = None
            for row in cursor.fetchall():
                verification_result['total_events'] += 1
                
                event_id, timestamp, hash_previous, hash_current, signature = row
                
                # Verify chain integrity
                if previous_hash and hash_previous != previous_hash:
                    verification_result['broken_chains'].append({
                        'event_id': event_id,
                        'expected': previous_hash,
                        'actual': hash_previous
                    })
                    verification_result['invalid_events'] += 1
                else:
                    # Verify signature
                    if not self._verify_signature(hash_current, signature):
                        verification_result['invalid_signatures'].append(event_id)
                        verification_result['invalid_events'] += 1
                    else:
                        verification_result['valid_events'] += 1
                
                previous_hash = hash_current
        
        return verification_result
    
    def _verify_signature(self, hash_value: str, signature: str) -> bool:
        """Verify event signature"""
        
        try:
            public_key = self.signing_key.public_key()
            public_key.verify(
                bytes.fromhex(signature),
                hash_value.encode(),
                padding.PSS(
                    mgf=padding.MGF1(hashes.SHA256()),
                    salt_length=padding.PSS.MAX_LENGTH
                ),
                hashes.SHA256()
            )
            return True
        except Exception:
            return False
    
    async def generate_compliance_report(self, 
                                       framework: str,
                                       start_date: datetime,
                                       end_date: datetime) -> Dict[str, Any]:
        """Generate compliance-specific audit report"""
        
        report = {
            'framework': framework,
            'period': {
                'start': start_date.isoformat(),
                'end': end_date.isoformat()
            },
            'summary': {},
            'events_by_type': {},
            'high_risk_events': [],
            'policy_violations': [],
            'access_patterns': {},
            'recommendations': []
        }
        
        with self.db_conn.cursor() as cursor:
            # Get events for framework
            cursor.execute("""
                SELECT event_id, timestamp, event_type, user_id, resource, 
                       action, result, details, risk_score
                FROM audit_events
                WHERE %s = ANY(compliance_frameworks)
                  AND timestamp >= %s AND timestamp <= %s
                ORDER BY timestamp
            """, (framework, start_date, end_date))
            
            events = cursor.fetchall()
            report['summary']['total_events'] = len(events)
            
            # Analyze events
            for event in events:
                event_id, timestamp, event_type, user_id, resource, action, result, details, risk_score = event
                
                # Count by type
                report['events_by_type'][event_type] = report['events_by_type'].get(event_type, 0) + 1
                
                # Collect high risk events
                if risk_score > 0.7:
                    report['high_risk_events'].append({
                        'event_id': event_id,
                        'timestamp': timestamp,
                        'event_type': event_type,
                        'user_id': user_id,
                        'risk_score': risk_score,
                        'details': details
                    })
                
                # Collect violations
                if event_type == 'policy.violation':
                    report['policy_violations'].append({
                        'event_id': event_id,
                        'timestamp': timestamp,
                        'user_id': user_id,
                        'resource': resource,
                        'details': details
                    })
            
            # Analyze access patterns
            report['access_patterns'] = self._analyze_access_patterns(events)
            
            # Generate recommendations
            report['recommendations'] = self._generate_recommendations(report)
        
        return report
    
    def _analyze_access_patterns(self, events) -> Dict[str, Any]:
        """Analyze access patterns from events"""
        
        patterns = {
            'peak_hours': {},
            'unusual_access': [],
            'frequent_resources': {},
            'user_activity': {}
        }
        
        for event in events:
            # Analyze by hour
            hour = datetime.fromisoformat(event[1]).hour
            patterns['peak_hours'][hour] = patterns['peak_hours'].get(hour, 0) + 1
            
            # Track resource access
            if event[4]:  # resource
                patterns['frequent_resources'][event[4]] = patterns['frequent_resources'].get(event[4], 0) + 1
            
            # Track user activity
            if event[3]:  # user_id
                if event[3] not in patterns['user_activity']:
                    patterns['user_activity'][event[3]] = {
                        'total_events': 0,
                        'failures': 0,
                        'high_risk': 0
                    }
                patterns['user_activity'][event[3]]['total_events'] += 1
                if event[6] == 'failure':
                    patterns['user_activity'][event[3]]['failures'] += 1
                if event[8] > 0.7:  # risk_score
                    patterns['user_activity'][event[3]]['high_risk'] += 1
        
        return patterns
    
    def _generate_recommendations(self, report: Dict[str, Any]) -> List[str]:
        """Generate recommendations based on audit analysis"""
        
        recommendations = []
        
        # Check for high risk patterns
        if len(report['high_risk_events']) > 10:
            recommendations.append(
                "High number of high-risk events detected. Review security controls and user training."
            )
        
        # Check for policy violations
        if len(report['policy_violations']) > 0:
            recommendations.append(
                f"Found {len(report['policy_violations'])} policy violations. Implement additional preventive controls."
            )
        
        # Check access patterns
        if report['access_patterns'].get('unusual_access'):
            recommendations.append(
                "Unusual access patterns detected. Consider implementing behavioral analytics."
            )
        
        # Check user activity
        for user_id, activity in report['access_patterns'].get('user_activity', {}).items():
            if activity['failures'] > 5:
                recommendations.append(
                    f"User {user_id} has high failure rate. Review permissions and provide training."
                )
        
        return recommendations


# Database schema
AUDIT_TABLE_SCHEMA = """
CREATE TABLE IF NOT EXISTS audit_events (
    event_id VARCHAR(32) PRIMARY KEY,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    user_id VARCHAR(128),
    session_id VARCHAR(128),
    ip_address INET,
    user_agent TEXT,
    resource TEXT,
    action VARCHAR(256) NOT NULL,
    result VARCHAR(50) NOT NULL,
    details JSONB,
    tags TEXT[],
    compliance_frameworks TEXT[],
    risk_score DECIMAL(3,2),
    hash_previous VARCHAR(64) NOT NULL,
    hash_current VARCHAR(64) NOT NULL,
    signature TEXT NOT NULL,
    
    -- Indexes for performance
    INDEX idx_timestamp (timestamp),
    INDEX idx_user_id (user_id),
    INDEX idx_event_type (event_type),
    INDEX idx_risk_score (risk_score),
    INDEX idx_compliance (compliance_frameworks) USING GIN
);

-- Partitioning by month for scalability
CREATE TABLE audit_events_y2024m01 PARTITION OF audit_events
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
"""


async def main():
    """Main function to run audit trail generator"""
    generator = AuditTrailGenerator()
    
    # Start event processor
    processor_task = asyncio.create_task(generator.process_events())
    
    # Example usage
    await generator.log_event(
        event_type=AuditEventType.LOGIN,
        action="User authentication",
        result="success",
        resource="/api/v1/auth/login",
        details={
            'method': 'oauth2',
            'provider': 'google'
        },
        tags=['authentication', 'oauth'],
        compliance_frameworks=['SOC2', 'ISO27001']
    )
    
    # Run processor
    await processor_task


if __name__ == "__main__":
    asyncio.run(main())