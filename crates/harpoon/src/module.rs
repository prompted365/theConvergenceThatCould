//! Composable Aho-Corasick Module Registry for EpitaphGuard.
//!
//! Extends the monolithic EpitaphGuard into a composable system where pattern sets
//! are loaded as modules from disk, composed per-context, and compiled into a single
//! Aho-Corasick automaton per severity tier. Still O(n) scanning — modules compose
//! at build time, not scan time.
//!
//! Three severity tiers:
//! - Critical: Hard block. Pipeline halts.
//! - Warning: Soft flag. Logged for audit, continues.
//! - Detect: Informational match for creative uses. No action taken, just reported.

use aho_corasick::AhoCorasick;
use anyhow::{bail, Context, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// Severity tier for pattern matches.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ModuleSeverity {
    Critical,
    Warning,
    Detect,
}

impl std::fmt::Display for ModuleSeverity {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ModuleSeverity::Critical => write!(f, "CRITICAL"),
            ModuleSeverity::Warning => write!(f, "WARNING"),
            ModuleSeverity::Detect => write!(f, "DETECT"),
        }
    }
}

/// A single pattern match with full provenance.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatternMatch {
    pub term: String,
    pub position: usize,
    pub context: String,
    pub severity: ModuleSeverity,
    pub module_id: String,
    pub domain: String,
}

/// Result of a composite scan.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResult {
    pub critical: Vec<PatternMatch>,
    pub warnings: Vec<PatternMatch>,
    pub detections: Vec<PatternMatch>,
    pub blocked: bool,
    pub modules_applied: Vec<String>,
}

/// Pattern tiers within a module JSON file.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatternTiers {
    #[serde(default)]
    pub critical: Vec<String>,
    #[serde(default)]
    pub warning: Vec<String>,
    #[serde(default)]
    pub detect: Vec<String>,
}

/// A loadable pattern module — deserialized from JSON on disk.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatternModule {
    pub id: String,
    pub domain: String,
    pub description: String,
    pub version: String,
    #[serde(default)]
    pub always_on: bool,
    pub patterns: PatternTiers,
    #[serde(default = "default_file_extensions")]
    pub file_extensions: Vec<String>,
    #[serde(default = "default_context_window")]
    pub context_window: usize,
}

fn default_file_extensions() -> Vec<String> {
    vec![".md".into(), ".txt".into(), ".json".into()]
}

fn default_context_window() -> usize {
    50
}

/// Internal: a pattern with its provenance for reverse-lookup after Aho-Corasick match.
#[derive(Debug, Clone)]
struct IndexedPattern {
    term: String,
    module_id: String,
    domain: String,
}

/// Registry that discovers available modules from a directory tree.
pub struct ModuleRegistry {
    modules: Vec<PatternModule>,
    root_dir: PathBuf,
}

impl ModuleRegistry {
    /// Discover all `.json` module files under the given directory.
    pub fn discover(root_dir: &Path) -> Result<Self> {
        if !root_dir.is_dir() {
            bail!("Module directory not found: {}", root_dir.display());
        }

        let mut modules = Vec::new();
        Self::walk_json_files(root_dir, &mut modules)?;

        Ok(Self {
            modules,
            root_dir: root_dir.to_path_buf(),
        })
    }

    fn walk_json_files(dir: &Path, modules: &mut Vec<PatternModule>) -> Result<()> {
        for entry in std::fs::read_dir(dir)
            .with_context(|| format!("reading module dir: {}", dir.display()))?
        {
            let entry = entry?;
            let path = entry.path();
            if path.is_dir() {
                Self::walk_json_files(&path, modules)?;
            } else if path.extension().map_or(false, |e| e == "json") {
                let content = std::fs::read_to_string(&path)
                    .with_context(|| format!("reading module: {}", path.display()))?;
                match serde_json::from_str::<PatternModule>(&content) {
                    Ok(module) => modules.push(module),
                    Err(e) => {
                        tracing::warn!("Skipping invalid module {}: {}", path.display(), e);
                    }
                }
            }
        }
        Ok(())
    }

    /// Root directory for this registry.
    pub fn root_dir(&self) -> &Path {
        &self.root_dir
    }

    /// All discovered modules.
    pub fn modules(&self) -> &[PatternModule] {
        &self.modules
    }

    /// Modules with `always_on: true`.
    pub fn always_on(&self) -> Vec<&PatternModule> {
        self.modules.iter().filter(|m| m.always_on).collect()
    }

    /// Modules matching a domain prefix (e.g. "compliance.fda" matches "compliance.fda.extended").
    pub fn by_domain(&self, domain: &str) -> Vec<&PatternModule> {
        self.modules
            .iter()
            .filter(|m| m.domain.starts_with(domain))
            .collect()
    }

    /// Get a specific module by ID.
    pub fn by_id(&self, id: &str) -> Option<&PatternModule> {
        self.modules.iter().find(|m| m.id == id)
    }

    /// Select modules: all always_on + those matching domain filter + specific IDs.
    pub fn select(
        &self,
        domain: Option<&str>,
        module_ids: Option<&[String]>,
    ) -> Vec<&PatternModule> {
        let mut seen = std::collections::HashSet::new();
        let mut selected = Vec::new();

        // Always-on modules first
        for m in self.always_on() {
            if seen.insert(&m.id) {
                selected.push(m);
            }
        }

        // Domain filter
        if let Some(domain) = domain {
            for m in self.by_domain(domain) {
                if seen.insert(&m.id) {
                    selected.push(m);
                }
            }
        }

        // Specific module IDs
        if let Some(ids) = module_ids {
            for id in ids {
                if let Some(m) = self.by_id(id) {
                    if seen.insert(&m.id) {
                        selected.push(m);
                    }
                }
            }
        }

        selected
    }
}

/// Composite guard built from selected modules.
/// Compiles ONE Aho-Corasick automaton per severity tier.
pub struct CompositeGuard {
    critical_ac: AhoCorasick,
    warning_ac: AhoCorasick,
    detect_ac: AhoCorasick,
    critical_index: Vec<IndexedPattern>,
    warning_index: Vec<IndexedPattern>,
    detect_index: Vec<IndexedPattern>,
    modules_applied: Vec<String>,
    file_extensions: Vec<String>,
    context_window: usize,
}

impl CompositeGuard {
    /// Build a composite guard from a set of modules.
    pub fn from_modules(modules: &[&PatternModule]) -> Result<Self> {
        let mut critical_patterns: Vec<IndexedPattern> = Vec::new();
        let mut warning_patterns: Vec<IndexedPattern> = Vec::new();
        let mut detect_patterns: Vec<IndexedPattern> = Vec::new();
        let mut modules_applied = Vec::new();
        let mut extensions: HashMap<String, ()> = HashMap::new();
        let mut context_window: usize = 50;

        for module in modules {
            modules_applied.push(module.id.clone());
            context_window = context_window.max(module.context_window);

            for ext in &module.file_extensions {
                extensions.insert(ext.clone(), ());
            }

            for term in &module.patterns.critical {
                critical_patterns.push(IndexedPattern {
                    term: term.clone(),
                    module_id: module.id.clone(),
                    domain: module.domain.clone(),
                });
            }
            for term in &module.patterns.warning {
                warning_patterns.push(IndexedPattern {
                    term: term.clone(),
                    module_id: module.id.clone(),
                    domain: module.domain.clone(),
                });
            }
            for term in &module.patterns.detect {
                detect_patterns.push(IndexedPattern {
                    term: term.clone(),
                    module_id: module.id.clone(),
                    domain: module.domain.clone(),
                });
            }
        }

        let critical_terms: Vec<&str> = critical_patterns.iter().map(|p| p.term.as_str()).collect();
        let warning_terms: Vec<&str> = warning_patterns.iter().map(|p| p.term.as_str()).collect();
        let detect_terms: Vec<&str> = detect_patterns.iter().map(|p| p.term.as_str()).collect();

        let file_extensions: Vec<String> = extensions.into_keys().collect();

        Ok(Self {
            critical_ac: AhoCorasick::new(&critical_terms)?,
            warning_ac: AhoCorasick::new(&warning_terms)?,
            detect_ac: AhoCorasick::new(&detect_terms)?,
            critical_index: critical_patterns,
            warning_index: warning_patterns,
            detect_index: detect_patterns,
            modules_applied,
            file_extensions,
            context_window,
        })
    }

    /// Scan text, returning all matches with provenance across all tiers.
    pub fn scan(&self, text: &str) -> ScanResult {
        let lower = text.to_lowercase();
        let ctx_window = self.context_window;

        let critical: Vec<PatternMatch> = self
            .critical_ac
            .find_iter(&lower)
            .map(|mat| {
                let p = &self.critical_index[mat.pattern().as_usize()];
                PatternMatch {
                    term: p.term.clone(),
                    position: mat.start(),
                    context: extract_context(&lower, mat.start(), mat.end(), ctx_window),
                    severity: ModuleSeverity::Critical,
                    module_id: p.module_id.clone(),
                    domain: p.domain.clone(),
                }
            })
            .collect();

        let warnings: Vec<PatternMatch> = self
            .warning_ac
            .find_iter(&lower)
            .map(|mat| {
                let p = &self.warning_index[mat.pattern().as_usize()];
                PatternMatch {
                    term: p.term.clone(),
                    position: mat.start(),
                    context: extract_context(&lower, mat.start(), mat.end(), ctx_window),
                    severity: ModuleSeverity::Warning,
                    module_id: p.module_id.clone(),
                    domain: p.domain.clone(),
                }
            })
            .collect();

        let detections: Vec<PatternMatch> = self
            .detect_ac
            .find_iter(&lower)
            .map(|mat| {
                let p = &self.detect_index[mat.pattern().as_usize()];
                PatternMatch {
                    term: p.term.clone(),
                    position: mat.start(),
                    context: extract_context(&lower, mat.start(), mat.end(), ctx_window),
                    severity: ModuleSeverity::Detect,
                    module_id: p.module_id.clone(),
                    domain: p.domain.clone(),
                }
            })
            .collect();

        let blocked = !critical.is_empty();

        ScanResult {
            critical,
            warnings,
            detections,
            blocked,
            modules_applied: self.modules_applied.clone(),
        }
    }

    /// Scan a file on disk.
    pub fn scan_file(&self, path: &Path) -> Result<ScanResult> {
        let content = std::fs::read_to_string(path)
            .with_context(|| format!("reading file: {}", path.display()))?;
        Ok(self.scan(&content))
    }

    /// Scan all matching files in a directory tree.
    pub fn scan_directory(&self, dir: &Path) -> Result<ScanResult> {
        if !dir.is_dir() {
            bail!("Not a directory: {}", dir.display());
        }

        let mut combined = ScanResult {
            critical: Vec::new(),
            warnings: Vec::new(),
            detections: Vec::new(),
            blocked: false,
            modules_applied: self.modules_applied.clone(),
        };

        for path in walk_files(dir)? {
            if let Some(ext) = path.extension() {
                let dot_ext = format!(".{}", ext.to_string_lossy().to_lowercase());
                if self.file_extensions.iter().any(|e| e == &dot_ext) {
                    let result = self.scan_file(&path)?;
                    combined.critical.extend(result.critical);
                    combined.warnings.extend(result.warnings);
                    combined.detections.extend(result.detections);
                    if result.blocked {
                        combined.blocked = true;
                    }
                }
            }
        }

        Ok(combined)
    }

    /// Which modules were compiled into this guard.
    pub fn modules_applied(&self) -> &[String] {
        &self.modules_applied
    }
}

/// Extract context around a match.
fn extract_context(text: &str, start: usize, end: usize, window: usize) -> String {
    let ctx_start = start.saturating_sub(window);
    let ctx_end = (end + window).min(text.len());
    text[ctx_start..ctx_end].to_string()
}

/// Simple recursive file walker.
fn walk_files(dir: &Path) -> Result<Vec<PathBuf>> {
    let mut files = Vec::new();
    for entry in std::fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_dir() {
            files.extend(walk_files(&path)?);
        } else {
            files.push(path);
        }
    }
    Ok(files)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn make_test_module(id: &str, domain: &str, always_on: bool) -> PatternModule {
        PatternModule {
            id: id.to_string(),
            domain: domain.to_string(),
            description: format!("Test module {}", id),
            version: "1.0.0".to_string(),
            always_on,
            patterns: PatternTiers {
                critical: vec!["cancer".into(), "cures".into()],
                warning: vec!["healing".into(), "detox".into()],
                detect: vec!["energy".into(), "frequency".into()],
            },
            file_extensions: default_file_extensions(),
            context_window: 50,
        }
    }

    #[test]
    fn test_module_json_roundtrip() {
        let module = make_test_module("test_mod", "test.domain", false);
        let json = serde_json::to_string_pretty(&module).unwrap();
        let parsed: PatternModule = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.id, "test_mod");
        assert_eq!(parsed.domain, "test.domain");
        assert!(!parsed.always_on);
        assert_eq!(parsed.patterns.critical.len(), 2);
    }

    #[test]
    fn test_composite_guard_scan_critical() {
        let module = make_test_module("fda", "compliance.fda", true);
        let guard = CompositeGuard::from_modules(&[&module]).unwrap();
        let result = guard.scan("This cures cancer effectively");
        assert!(result.blocked);
        assert!(result.critical.len() >= 2);
        assert!(result.critical.iter().all(|m| m.module_id == "fda"));
        assert!(result
            .critical
            .iter()
            .all(|m| m.severity == ModuleSeverity::Critical));
    }

    #[test]
    fn test_composite_guard_scan_warning() {
        let module = make_test_module("fda", "compliance.fda", true);
        let guard = CompositeGuard::from_modules(&[&module]).unwrap();
        let result = guard.scan("Try our healing detox program");
        assert!(!result.blocked);
        assert!(result.warnings.len() >= 2);
        assert!(result
            .warnings
            .iter()
            .all(|m| m.severity == ModuleSeverity::Warning));
    }

    #[test]
    fn test_composite_guard_scan_detect() {
        let module = make_test_module("fda", "compliance.fda", true);
        let guard = CompositeGuard::from_modules(&[&module]).unwrap();
        let result = guard.scan("High frequency energy patterns detected");
        assert!(!result.blocked);
        assert!(result.detections.len() >= 2);
        assert!(result
            .detections
            .iter()
            .all(|m| m.severity == ModuleSeverity::Detect));
    }

    #[test]
    fn test_composite_guard_clean_text() {
        let module = make_test_module("fda", "compliance.fda", true);
        let guard = CompositeGuard::from_modules(&[&module]).unwrap();
        let result = guard.scan("A completely benign sentence about weather");
        assert!(!result.blocked);
        assert!(result.critical.is_empty());
        assert!(result.warnings.is_empty());
        assert!(result.detections.is_empty());
    }

    #[test]
    fn test_provenance_multi_module() {
        let mut mod_a = make_test_module("mod_a", "domain.a", false);
        mod_a.patterns.critical = vec!["alpha".into()];
        mod_a.patterns.warning = vec![];
        mod_a.patterns.detect = vec![];

        let mut mod_b = make_test_module("mod_b", "domain.b", false);
        mod_b.patterns.critical = vec!["beta".into()];
        mod_b.patterns.warning = vec![];
        mod_b.patterns.detect = vec![];

        let guard = CompositeGuard::from_modules(&[&mod_a, &mod_b]).unwrap();
        let result = guard.scan("alpha and beta both present");
        assert!(result.blocked);
        assert_eq!(result.critical.len(), 2);

        let alpha_match = result.critical.iter().find(|m| m.term == "alpha").unwrap();
        assert_eq!(alpha_match.module_id, "mod_a");
        assert_eq!(alpha_match.domain, "domain.a");

        let beta_match = result.critical.iter().find(|m| m.term == "beta").unwrap();
        assert_eq!(beta_match.module_id, "mod_b");
        assert_eq!(beta_match.domain, "domain.b");
    }

    #[test]
    fn test_module_registry_discover() {
        let dir = std::env::temp_dir().join("harpoon_registry_test");
        let _ = std::fs::remove_dir_all(&dir);
        let global_dir = dir.join("_global");
        std::fs::create_dir_all(&global_dir).unwrap();

        let module = make_test_module("fda_core", "compliance.fda", true);
        let json = serde_json::to_string_pretty(&module).unwrap();
        let mut f = std::fs::File::create(global_dir.join("fda_core.json")).unwrap();
        write!(f, "{}", json).unwrap();

        let extra_dir = dir.join("narrative");
        std::fs::create_dir_all(&extra_dir).unwrap();
        let mut narrative = make_test_module("zone_signals", "narrative", false);
        narrative.patterns.detect = vec!["zone".into()];
        let json2 = serde_json::to_string_pretty(&narrative).unwrap();
        let mut f2 = std::fs::File::create(extra_dir.join("zone_signals.json")).unwrap();
        write!(f2, "{}", json2).unwrap();

        let registry = ModuleRegistry::discover(&dir).unwrap();
        assert_eq!(registry.modules().len(), 2);
        assert_eq!(registry.always_on().len(), 1);
        assert_eq!(registry.always_on()[0].id, "fda_core");
        assert_eq!(registry.by_domain("narrative").len(), 1);

        let selected = registry.select(Some("narrative"), None);
        assert_eq!(selected.len(), 2); // fda_core (always_on) + zone_signals

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_registry_select_by_id() {
        let dir = std::env::temp_dir().join("harpoon_select_test");
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let mod_a = make_test_module("alpha", "domain.a", false);
        let mod_b = make_test_module("beta", "domain.b", false);
        let mut f1 = std::fs::File::create(dir.join("alpha.json")).unwrap();
        write!(f1, "{}", serde_json::to_string(&mod_a).unwrap()).unwrap();
        let mut f2 = std::fs::File::create(dir.join("beta.json")).unwrap();
        write!(f2, "{}", serde_json::to_string(&mod_b).unwrap()).unwrap();

        let registry = ModuleRegistry::discover(&dir).unwrap();
        let selected = registry.select(None, Some(&["beta".to_string()]));
        assert_eq!(selected.len(), 1);
        assert_eq!(selected[0].id, "beta");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_scan_file_on_disk() {
        let dir = std::env::temp_dir().join("harpoon_file_scan_test");
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let mut f = std::fs::File::create(dir.join("test.md")).unwrap();
        write!(f, "This content discusses cancer and healing practices").unwrap();

        let module = make_test_module("fda", "compliance.fda", true);
        let guard = CompositeGuard::from_modules(&[&module]).unwrap();

        let result = guard.scan_directory(&dir).unwrap();
        assert!(result.blocked);
        assert!(!result.critical.is_empty());
        assert!(!result.warnings.is_empty());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_modules_applied_tracking() {
        let mod_a = make_test_module("fda_core", "compliance.fda", true);
        let mod_b = make_test_module("governance", "canon", false);
        let guard = CompositeGuard::from_modules(&[&mod_a, &mod_b]).unwrap();
        let result = guard.scan("anything");
        assert_eq!(result.modules_applied, vec!["fda_core", "governance"]);
    }
}
