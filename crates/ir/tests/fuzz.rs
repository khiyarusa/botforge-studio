use botforge_ir::{migrate_json, validate_json};

const VALID_WELCOME: &str = include_str!("../../../fixtures/ir/valid-welcome.json");

fn iterations(default: usize) -> usize {
    std::env::var("BOTFORGE_FUZZ_ITERATIONS")
        .ok()
        .and_then(|value| value.trim().parse::<usize>().ok())
        .filter(|value| *value > 0)
        .unwrap_or(default)
}

struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self
            .0
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        self.0
    }

    fn pick(&mut self, alphabet: &[char]) -> char {
        alphabet[(self.next() as usize) % alphabet.len()]
    }

    fn random_text(&mut self, max_len: usize) -> String {
        let alphabet: Vec<char> = vec![
            '{', '}', '[', ']', '"', ':', ',', '\\', '\n', '\r', '\t', '\0', 'a', 'Z', '0', '9',
            ' ', '/', '🤖', 'س', 'ل', 'ا', 'م', '🙂',
        ];
        let len = (self.next() as usize) % (max_len + 1);
        (0..len).map(|_| self.pick(&alphabet)).collect()
    }
}

#[test]
fn validate_and_migrate_never_panic_on_random_text() {
    let mut rng = Rng(0x5f3759df);
    for _ in 0..iterations(250) {
        let raw = rng.random_text(160);
        let report = validate_json(&raw);
        assert_eq!(
            report.valid,
            report
                .diagnostics
                .iter()
                .all(|d| d.severity != botforge_ir::Severity::Error)
        );
        assert!(serde_json::to_string(&report).is_ok());
        let _ = migrate_json(&raw);
    }
}

#[test]
fn validate_returns_structured_reports_for_mutated_valid_ir() {
    let mut rng = Rng(0x1234abcd);
    let base: Vec<char> = VALID_WELCOME.chars().collect();
    let total = iterations(250);
    for iteration in 0..total {
        let mut mutated: Vec<char> = base.clone();
        match iteration % 4 {
            0 => {
                let cut = (rng.next() as usize) % (mutated.len() + 1);
                mutated.truncate(cut);
            }
            1 if !mutated.is_empty() => {
                let index = (rng.next() as usize) % mutated.len();
                mutated[index] = rng.pick(&['{', '}', '"', 'x', '0', '\0', '🙂']);
            }
            2 => {
                let index = (rng.next() as usize) % (mutated.len() + 1);
                mutated.insert(index, rng.pick(&['{', '}', '"', ',', '\\', '\n']));
            }
            _ => {
                let suffix = rng.random_text(40);
                mutated.extend(suffix.chars());
            }
        }
        let raw: String = mutated.into_iter().collect();
        let report = validate_json(&raw);
        assert!(serde_json::to_string(&report).is_ok());
        if !report.valid {
            assert!(!report.diagnostics.is_empty());
            assert!(report
                .diagnostics
                .iter()
                .all(|diagnostic| !diagnostic.code.is_empty()));
        }
        let _ = migrate_json(&raw);
    }
}

#[test]
fn random_json_values_are_safe_for_validation() {
    let mut rng = Rng(0x0badf00d);
    for _ in 0..iterations(250) {
        let raw = format!(
            "{{\"irVersion\":{},\"projectId\":\"{}\",\"name\":\"{}\",\"blocks\":[]}}",
            rng.next() % 4,
            rng.random_text(20),
            rng.random_text(20)
        );
        let report = validate_json(&raw);
        assert!(serde_json::to_string(&report).is_ok());
    }
}
