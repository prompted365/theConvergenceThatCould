#!/usr/bin/env python3
"""
Comprehensive Project Analysis Script for Ubiquity Harpoon
Generates a complete single source of truth for the entire project
"""

import json
import os
import subprocess
from pathlib import Path
from datetime import datetime
from collections import defaultdict

def run_command(cmd):
    """Execute shell command and return output"""
    try:
        result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
        return result.stdout.strip()
    except:
        return "0"

def count_lines_of_code(pattern, exclude_dirs=None):
    """Count lines of code for files matching pattern"""
    if exclude_dirs is None:
        exclude_dirs = ['target', 'node_modules', '__pycache__', '.git']
    
    exclude_str = ' '.join([f'-not -path "./{d}/*"' for d in exclude_dirs])
    cmd = f'find . -type f -name "{pattern}" {exclude_str} -exec wc -l {{}} + | tail -1'
    result = run_command(cmd)
    return int(result.split()[0]) if result and result.split() else 0

def count_files(pattern, exclude_dirs=None):
    """Count files matching pattern"""
    if exclude_dirs is None:
        exclude_dirs = ['target', 'node_modules', '__pycache__', '.git']
    
    exclude_str = ' '.join([f'-not -path "./{d}/*"' for d in exclude_dirs])
    cmd = f'find . -type f -name "{pattern}" {exclude_str} | wc -l'
    result = run_command(cmd)
    return int(result.strip()) if result else 0

def analyze_rust_crates():
    """Analyze all Rust crates in the project"""
    crates_path = Path('./crates')
    crates = {}
    
    if crates_path.exists():
        for crate_dir in crates_path.iterdir():
            if crate_dir.is_dir() and not crate_dir.name.startswith('.'):
                cargo_toml = crate_dir / 'Cargo.toml'
                if cargo_toml.exists():
                    src_files = list(crate_dir.rglob('*.rs'))
                    total_lines = 0
                    for file in src_files:
                        with open(file, 'r') as f:
                            total_lines += len(f.readlines())
                    
                    crates[crate_dir.name] = {
                        'files': len(src_files),
                        'lines': total_lines,
                        'path': str(crate_dir)
                    }
    
    return crates

def analyze_python_components():
    """Analyze Python components including ubiquity-harpoon app"""
    components = {}
    
    # Main Python app
    if Path('./ubiquity-harpoon/app').exists():
        py_files = list(Path('./ubiquity-harpoon').rglob('*.py'))
        total_lines = 0
        for file in py_files:
            try:
                with open(file, 'r') as f:
                    total_lines += len(f.readlines())
            except:
                pass
        
        components['ubiquity-harpoon'] = {
            'files': len(py_files),
            'lines': total_lines,
            'modules': len(list(Path('./ubiquity-harpoon/app').glob('*/')))
        }
    
    # Scripts
    script_files = list(Path('./scripts').rglob('*.py'))
    script_lines = sum(len(open(f, 'r').readlines()) for f in script_files)
    
    components['scripts'] = {
        'files': len(script_files),
        'lines': script_lines
    }
    
    return components

def analyze_gtm_documentation():
    """Analyze GTM documentation structure"""
    gtm_path = Path('./docs/gtm')
    docs = defaultdict(lambda: {'files': 0, 'lines': 0})
    
    if gtm_path.exists():
        for md_file in gtm_path.rglob('*.md'):
            category = md_file.parent.name
            with open(md_file, 'r') as f:
                lines = len(f.readlines())
            docs[category]['files'] += 1
            docs[category]['lines'] += lines
    
    return dict(docs)

def analyze_ai_agents():
    """Analyze AI agents defined in the project"""
    agents_path = Path('./docs/gtm/compliance/ai-agents')
    agents = []
    
    if agents_path.exists():
        for agent_file in agents_path.glob('*.md'):
            agent_name = agent_file.stem.replace('-', ' ').title()
            agents.append({
                'name': agent_name,
                'file': str(agent_file),
                'type': 'compliance'
            })
    
    return agents

def analyze_web_components():
    """Analyze web UI and TypeScript components"""
    components = {}
    
    # Web UI
    web_dirs = ['web-ui', 'mcp-webstack_qoq_patched/apps/web']
    for web_dir in web_dirs:
        if Path(web_dir).exists():
            ts_files = list(Path(web_dir).rglob('*.ts'))
            tsx_files = list(Path(web_dir).rglob('*.tsx'))
            js_files = list(Path(web_dir).rglob('*.js'))
            
            total_files = len(ts_files) + len(tsx_files) + len(js_files)
            if total_files > 0:
                components[web_dir] = {
                    'typescript_files': len(ts_files) + len(tsx_files),
                    'javascript_files': len(js_files),
                    'total_files': total_files
                }
    
    return components

def analyze_infrastructure():
    """Analyze infrastructure and configuration files"""
    infra = {
        'docker': {
            'dockerfiles': count_files('Dockerfile*'),
            'compose_files': count_files('docker-compose*.yml')
        },
        'kubernetes': {
            'yaml_files': len(list(Path('./k8s').glob('*.yaml'))) if Path('./k8s').exists() else 0
        },
        'config': {
            'yaml_files': count_files('*.yaml'),
            'toml_files': count_files('*.toml', exclude_dirs=['target']),
            'json_files': count_files('*.json', exclude_dirs=['target', 'node_modules'])
        }
    }
    
    return infra

def main():
    """Generate comprehensive project analysis"""
    print("Analyzing Ubiquity Harpoon project...")
    
    analysis = {
        'project': 'Ubiquity Harpoon - Complete Analysis',
        'analysis_date': datetime.now().isoformat(),
        'overview': {
            'description': 'Enterprise AI infrastructure with compliance automation',
            'primary_languages': ['Rust', 'Python', 'TypeScript'],
            'architecture': 'Microservices with Rust core and Python/TS frontends'
        },
        'file_counts': {
            'rust': {
                'files': count_files('*.rs', exclude_dirs=['target']),
                'lines': count_lines_of_code('*.rs')
            },
            'python': {
                'files': count_files('*.py'),
                'lines': count_lines_of_code('*.py')
            },
            'typescript': {
                'files': count_files('*.ts') + count_files('*.tsx'),
                'lines': count_lines_of_code('*.ts') + count_lines_of_code('*.tsx')
            },
            'javascript': {
                'files': count_files('*.js', exclude_dirs=['target', 'node_modules']),
                'lines': count_lines_of_code('*.js', exclude_dirs=['target', 'node_modules'])
            },
            'shell': {
                'files': count_files('*.sh'),
                'lines': count_lines_of_code('*.sh')
            },
            'markdown': {
                'files': count_files('*.md'),
                'lines': count_lines_of_code('*.md'),
                'gtm_docs': count_files('*.md', exclude_dirs=['target']) - count_files('README.md')
            },
            'yaml': {
                'files': count_files('*.yaml') + count_files('*.yml'),
                'lines': count_lines_of_code('*.yaml') + count_lines_of_code('*.yml')
            },
            'toml': {
                'files': count_files('*.toml', exclude_dirs=['target']),
                'lines': count_lines_of_code('*.toml', exclude_dirs=['target'])
            },
            'json': {
                'files': count_files('*.json', exclude_dirs=['target', 'node_modules']),
                'lines': count_lines_of_code('*.json', exclude_dirs=['target', 'node_modules'])
            }
        },
        'components': {
            'rust_crates': analyze_rust_crates(),
            'python_components': analyze_python_components(),
            'web_components': analyze_web_components(),
            'gtm_documentation': analyze_gtm_documentation(),
            'ai_agents': analyze_ai_agents(),
            'infrastructure': analyze_infrastructure()
        },
        'compliance_frameworks': [
            'HIPAA', 'SOC2', 'GDPR', 'PCI-DSS', 'ISO27001', 'NIST'
        ],
        'automation_tools': {
            'compliance_scanner': 'scripts/compliance/compliance-scanner.py',
            'audit_trail_generator': 'scripts/compliance/audit-trail-generator.py',
            'policy_generator': 'scripts/compliance/generate-policy-templates.py',
            'compliance_dashboard': 'scripts/compliance/compliance-dashboard.py',
            'analysis_tools': [
                'scripts/analyze_codebase.py',
                'scripts/generate_unified_analysis.py',
                'scripts/generate_network_graph.py'
            ]
        },
        'key_features': [
            'Multi-tenant architecture with GPU resource management',
            'Comprehensive compliance automation framework',
            'AI-powered compliance agents',
            'Real-time metrics and monitoring',
            'Enterprise-grade authentication and authorization',
            'Automated audit trail generation',
            'Policy template generation',
            'Network visualization and analysis tools'
        ],
        'totals': {
            'total_files': 0,  # Will be calculated
            'total_lines_of_code': 0,  # Will be calculated
            'documentation_pages': 0  # Will be calculated
        }
    }
    
    # Calculate totals
    total_files = sum(lang['files'] for lang in analysis['file_counts'].values())
    total_loc = sum(lang['lines'] for lang in analysis['file_counts'].values())
    doc_pages = analysis['file_counts']['markdown']['files']
    
    analysis['totals'] = {
        'total_files': total_files,
        'total_lines_of_code': total_loc,
        'documentation_pages': doc_pages,
        'rust_crates': len(analysis['components']['rust_crates']),
        'ai_agents': len(analysis['components']['ai_agents'])
    }
    
    # Save analysis
    output_path = Path('./reports/comprehensive_analysis.json')
    output_path.parent.mkdir(exist_ok=True)
    
    with open(output_path, 'w') as f:
        json.dump(analysis, f, indent=2)
    
    print(f"Analysis complete! Saved to {output_path}")
    print(f"\nProject Summary:")
    print(f"- Total Files: {total_files:,}")
    print(f"- Total Lines of Code: {total_loc:,}")
    print(f"- Rust Crates: {len(analysis['components']['rust_crates'])}")
    print(f"- Documentation Files: {doc_pages}")
    print(f"- AI Agents: {len(analysis['components']['ai_agents'])}")

if __name__ == '__main__':
    main()