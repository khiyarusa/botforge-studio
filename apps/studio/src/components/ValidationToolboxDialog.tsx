import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { useI18n } from "../i18n";
import {
  maskText,
  regexMatches,
  sanitizeText,
  type MaskMode,
  type SanitizeMode,
} from "../learning/validation-blocks";

interface ValidationToolboxDialogProps {
  onClose: () => void;
}

const REGEX_PRESETS = {
  digits: "^[0-9]+$",
  email: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
  username: "^[A-Za-z0-9_]{3,20}$",
  phone: "^\\+?[0-9]{7,15}$",
  url: "^https://[^\\s]+$",
} as const;

type RegexPreset = keyof typeof REGEX_PRESETS | "custom";

export function ValidationToolboxDialog({ onClose }: ValidationToolboxDialogProps) {
  const { t } = useI18n();
  const [preset, setPreset] = useState<RegexPreset>("digits");
  const [pattern, setPattern] = useState<string>(REGEX_PRESETS.digits);
  const [regexSample, setRegexSample] = useState("12345");
  const [sanitizeMode, setSanitizeMode] = useState<SanitizeMode>("strip_html");
  const [sanitizeSample, setSanitizeSample] = useState("<b> Hello 123 </b>");
  const [maskMode, setMaskMode] = useState<MaskMode>("email");
  const [maskSample, setMaskSample] = useState("mina@example.com");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const matches = regexMatches(regexSample, pattern);
  const sanitized = sanitizeText(sanitizeSample, sanitizeMode);
  const masked = maskText(maskSample, maskMode);

  function changePreset(next: RegexPreset) {
    setPreset(next);
    if (next !== "custom") {
      setPattern(REGEX_PRESETS[next]);
    }
  }

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel validation-tools-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="validation-tools-title"
        aria-describedby="validation-tools-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="validation-tools-title">{t.validationTools.title}</h2>
            <p id="validation-tools-subtitle" className="panel-subtitle">
              {t.validationTools.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.validationTools.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body validation-tools-body">
          <section className="validation-tool-card" aria-labelledby="vt-regex-title">
            <h3 id="vt-regex-title">{t.validationTools.regexTitle}</h3>
            <p className="side-subtitle">{t.validationTools.regexHint}</p>
            <div className="field">
              <label htmlFor="vt-regex-preset">{t.validationTools.presetLabel}</label>
              <select
                id="vt-regex-preset"
                value={preset}
                onChange={(event) => changePreset(event.target.value as RegexPreset)}
              >
                {(Object.keys(REGEX_PRESETS) as Array<keyof typeof REGEX_PRESETS>).map((name) => (
                  <option key={name} value={name}>
                    {t.validationTools.presets[name]}
                  </option>
                ))}
                <option value="custom">{t.validationTools.presets.custom}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vt-regex-pattern">{t.validationTools.patternLabel}</label>
              <input
                id="vt-regex-pattern"
                type="text"
                dir="ltr"
                value={pattern}
                maxLength={160}
                onChange={(event) => {
                  setPreset("custom");
                  setPattern(event.target.value);
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="vt-regex-sample">{t.validationTools.sampleLabel}</label>
              <input
                id="vt-regex-sample"
                type="text"
                dir="auto"
                value={regexSample}
                maxLength={160}
                onChange={(event) => setRegexSample(event.target.value)}
              />
            </div>
            <p
              className={`validation-live-result ${matches ? "is-pass" : "is-fail"}`}
              role="status"
              aria-live="polite"
              data-testid="regex-live-result"
            >
              {matches ? t.validationTools.match : t.validationTools.noMatch}
            </p>
          </section>

          <section className="validation-tool-card" aria-labelledby="vt-sanitize-title">
            <h3 id="vt-sanitize-title">{t.validationTools.sanitizeTitle}</h3>
            <p className="side-subtitle">{t.validationTools.sanitizeHint}</p>
            <div className="field">
              <label htmlFor="vt-sanitize-mode">{t.validationTools.modeLabel}</label>
              <select
                id="vt-sanitize-mode"
                value={sanitizeMode}
                onChange={(event) => setSanitizeMode(event.target.value as SanitizeMode)}
              >
                <option value="trim">{t.validationTools.sanitizeModes.trim}</option>
                <option value="lower">{t.validationTools.sanitizeModes.lower}</option>
                <option value="upper">{t.validationTools.sanitizeModes.upper}</option>
                <option value="digits">{t.validationTools.sanitizeModes.digits}</option>
                <option value="alnum">{t.validationTools.sanitizeModes.alnum}</option>
                <option value="strip_html">{t.validationTools.sanitizeModes.strip_html}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vt-sanitize-sample">{t.validationTools.inputLabel}</label>
              <input
                id="vt-sanitize-sample"
                type="text"
                dir="auto"
                value={sanitizeSample}
                maxLength={160}
                onChange={(event) => setSanitizeSample(event.target.value)}
              />
            </div>
            <p className="validation-live-output" role="status" aria-live="polite">
              <strong>{t.validationTools.outputLabel}</strong>
              <code data-testid="sanitize-live-result">{sanitized}</code>
            </p>
          </section>

          <section className="validation-tool-card" aria-labelledby="vt-mask-title">
            <h3 id="vt-mask-title">{t.validationTools.maskTitle}</h3>
            <p className="side-subtitle">{t.validationTools.maskHint}</p>
            <div className="field">
              <label htmlFor="vt-mask-mode">{t.validationTools.modeLabel}</label>
              <select
                id="vt-mask-mode"
                value={maskMode}
                onChange={(event) => setMaskMode(event.target.value as MaskMode)}
              >
                <option value="email">{t.validationTools.maskModes.email}</option>
                <option value="phone">{t.validationTools.maskModes.phone}</option>
                <option value="card">{t.validationTools.maskModes.card}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vt-mask-sample">{t.validationTools.inputLabel}</label>
              <input
                id="vt-mask-sample"
                type="text"
                dir="auto"
                value={maskSample}
                maxLength={160}
                onChange={(event) => setMaskSample(event.target.value)}
              />
            </div>
            <p className="validation-live-output" role="status" aria-live="polite">
              <strong>{t.validationTools.outputLabel}</strong>
              <code data-testid="mask-live-result">{masked}</code>
            </p>
          </section>
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.validationTools.close}
          </button>
        </div>
      </div>
    </div>
  );
}
