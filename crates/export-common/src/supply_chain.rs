//! Dependency lockfile and CycloneDX SBOM helpers shared by exporters.

use serde_json::json;

/// Renders a deterministic minimal CycloneDX 1.5 SBOM for an exported project.
/// Each component is `(name, version, purl)`.
pub fn render_sbom(project_name: &str, components: &[(String, String, String)]) -> String {
    let mut sorted: Vec<&(String, String, String)> = components.iter().collect();
    sorted.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.cmp(&b.1)));
    let list: Vec<serde_json::Value> = sorted
        .into_iter()
        .map(|(name, version, purl)| {
            json!({
                "type": "library",
                "bom-ref": purl,
                "name": name,
                "version": version,
                "purl": purl,
            })
        })
        .collect();
    let sbom = json!({
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "version": 1,
        "metadata": {
            "tools": [{
                "vendor": "BotForge",
                "name": "BotForge Studio",
                "version": "3.0.0"
            }],
            "component": {
                "type": "application",
                "bom-ref": "project",
                "name": project_name,
                "version": "0.1.0"
            }
        },
        "components": list
    });
    format!(
        "{}\n",
        serde_json::to_string_pretty(&sbom).unwrap_or_else(|_| "{}".to_string())
    )
}
