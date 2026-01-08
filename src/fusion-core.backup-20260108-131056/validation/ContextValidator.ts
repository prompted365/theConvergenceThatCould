/**
 * operationTorque Context Validator
 *
 * Validates context persistence integrity ensuring:
 * - Memory pool consistency
 * - Index integrity
 * - Relationship integrity
 * - No data corruption
 * - Proper scope management
 */

import {
  ContextValidationResult,
  ValidationCheck,
  MemoryPoolHealth,
} from './types.js';

export class ContextValidator {
  /**
   * Validate context integrity
   */
  async validateContext(contextData: any, contextId: string, scope: any): Promise<ContextValidationResult> {
    const checks: ValidationCheck[] = [];
    const startTime = Date.now();

    // 1. Memory pool validation
    checks.push(await this.validateMemoryPools(contextData));

    // 2. Index integrity
    checks.push(await this.validateIndexes(contextData));

    // 3. Relationship integrity
    checks.push(await this.validateRelationships(contextData));

    // 4. Scope consistency
    checks.push(await this.validateScope(contextData, scope));

    // 5. Data structure integrity
    checks.push(await this.validateDataStructure(contextData));

    const memoryPoolHealth = this.assessMemoryPoolHealth(contextData);
    const integrityScore = this.calculateIntegrityScore(checks);
    const passed = checks.every(c => c.passed || c.severity === 'low');

    return {
      passed,
      gateId: 'context_validation',
      timestamp: new Date(),
      checks,
      contextId,
      scope: scope.venture || 'global',
      integrityScore,
      consistency: checks.find(c => c.checkId === 'scope_consistency')?.passed || false,
      indexIntegrity: checks.find(c => c.checkId === 'index_integrity')?.passed || false,
      relationshipIntegrity: checks.find(c => c.checkId === 'relationship_integrity')?.passed || false,
      memoryPoolHealth,
      metrics: {
        validation_duration_ms: Date.now() - startTime,
        check_count: checks.length,
      },
    };
  }

  private async validateMemoryPools(contextData: any): Promise<ValidationCheck> {
    const errors: string[] = [];
    const poolNames = ['immediate', 'working', 'contextual', 'pattern'];

    for (const poolName of poolNames) {
      const pool = contextData[poolName];
      if (!pool || typeof pool !== 'object') {
        errors.push(`Missing or invalid ${poolName} memory pool`);
        continue;
      }

      // Check if pool is a Map or has Map-like structure
      if (!pool.size && !pool.entries) {
        errors.push(`${poolName} pool is not a valid Map structure`);
      }
    }

    return {
      checkId: 'memory_pool_validation',
      name: 'Memory Pool Validation',
      passed: errors.length === 0,
      severity: 'critical',
      message: errors.length === 0 ? 'All memory pools valid' : `Pool errors: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateIndexes(contextData: any): Promise<ValidationCheck> {
    const warnings: string[] = [];

    // Check venture index
    if (contextData.ventureIndex && !(contextData.ventureIndex instanceof Map)) {
      warnings.push('Venture index is not a Map');
    }

    // Check stakeholder index
    if (contextData.stakeholderIndex && !(contextData.stakeholderIndex instanceof Map)) {
      warnings.push('Stakeholder index is not a Map');
    }

    return {
      checkId: 'index_integrity',
      name: 'Index Integrity',
      passed: warnings.length === 0,
      severity: 'high',
      message: warnings.length === 0 ? 'Indexes valid' : `Index issues: ${warnings.join(', ')}`,
      data: { warnings },
    };
  }

  private async validateRelationships(contextData: any): Promise<ValidationCheck> {
    const errors: string[] = [];

    // Check if relationships map exists
    if (contextData.relationships && !(contextData.relationships instanceof Map)) {
      errors.push('Relationships is not a Map');
    }

    // Validate relationship structure
    if (contextData.relationships instanceof Map) {
      for (const [person, data] of contextData.relationships.entries()) {
        if (!person || typeof person !== 'string') {
          errors.push('Invalid person key in relationships');
        }
        if (!data || typeof data !== 'object') {
          errors.push(`Invalid relationship data for ${person}`);
        }
      }
    }

    return {
      checkId: 'relationship_integrity',
      name: 'Relationship Integrity',
      passed: errors.length === 0,
      severity: 'high',
      message: errors.length === 0 ? 'Relationships valid' : `Relationship errors: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateScope(contextData: any, scope: any): Promise<ValidationCheck> {
    const warnings: string[] = [];

    if (!scope || typeof scope !== 'object') {
      warnings.push('Invalid scope object');
    }

    // Check for valid venture if specified
    const validVentures = ['sunlink', 'voicelens', 'integraite', 'eesystem', 'forge', 'ubiquity'];
    if (scope.venture && !validVentures.includes(scope.venture)) {
      warnings.push(`Unknown venture: ${scope.venture}`);
    }

    return {
      checkId: 'scope_consistency',
      name: 'Scope Consistency',
      passed: warnings.length === 0,
      severity: 'medium',
      message: warnings.length === 0 ? 'Scope valid' : `Scope issues: ${warnings.join(', ')}`,
      data: { scope, warnings },
    };
  }

  private async validateDataStructure(contextData: any): Promise<ValidationCheck> {
    const errors: string[] = [];

    if (!contextData || typeof contextData !== 'object') {
      errors.push('Context data is not an object');
      return {
        checkId: 'data_structure',
        name: 'Data Structure Validation',
        passed: false,
        severity: 'critical',
        message: 'Invalid context data structure',
        data: { errors },
      };
    }

    // Check for circular references (would cause serialization issues)
    try {
      JSON.stringify(contextData);
    } catch (error: any) {
      if (error.message.includes('circular')) {
        errors.push('Circular reference detected in context data');
      }
    }

    return {
      checkId: 'data_structure',
      name: 'Data Structure Validation',
      passed: errors.length === 0,
      severity: 'high',
      message: errors.length === 0 ? 'Data structure valid' : `Structure errors: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private assessMemoryPoolHealth(contextData: any): MemoryPoolHealth[] {
    const health: MemoryPoolHealth[] = [];
    const poolNames: Array<'immediate' | 'working' | 'contextual' | 'pattern'> = [
      'immediate',
      'working',
      'contextual',
      'pattern',
    ];

    for (const poolName of poolNames) {
      const pool = contextData[poolName];
      const signalCount = pool?.size || 0;

      let healthStatus: 'healthy' | 'degraded' | 'critical';
      const issues: string[] = [];

      // Assess health based on pool size and characteristics
      if (poolName === 'immediate' && signalCount > 100) {
        healthStatus = 'degraded';
        issues.push('Immediate pool too large (> 100 signals)');
      } else if (poolName === 'working' && signalCount > 1000) {
        healthStatus = 'degraded';
        issues.push('Working pool too large (> 1000 signals)');
      } else if (signalCount === 0 && poolName !== 'immediate') {
        healthStatus = 'degraded';
        issues.push('Pool is empty');
      } else {
        healthStatus = 'healthy';
      }

      health.push({
        poolName,
        signalCount,
        healthStatus,
        issues: issues.length > 0 ? issues : undefined,
      });
    }

    return health;
  }

  private calculateIntegrityScore(checks: ValidationCheck[]): number {
    const criticalChecks = checks.filter(c => c.severity === 'critical');
    const highChecks = checks.filter(c => c.severity === 'high');

    // Critical checks must all pass
    if (criticalChecks.some(c => !c.passed)) {
      return 0;
    }

    // Calculate weighted score
    const weights = {
      critical: 0.4,
      high: 0.3,
      medium: 0.2,
      low: 0.1,
    };

    let score = 0;
    let totalWeight = 0;

    for (const check of checks) {
      const weight = weights[check.severity];
      totalWeight += weight;
      if (check.passed) {
        score += weight;
      }
    }

    return totalWeight > 0 ? score / totalWeight : 0;
  }
}

// Singleton instance
let contextValidatorInstance: ContextValidator | null = null;

export function getContextValidator(): ContextValidator {
  if (!contextValidatorInstance) {
    contextValidatorInstance = new ContextValidator();
  }
  return contextValidatorInstance;
}
