import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import {
  addBotProfile,
  deleteBotSecret,
  hasBotSecret,
  isBotKeychainAvailable,
  loadProfileStore,
  removeBotProfile,
  saveBotSecret,
  saveProfileStore,
  setActiveBotProfile,
  updateBotProfile,
  validateProfileDraft,
  type BotProfileStore,
} from "../multibot/profiles";

interface BotProfilesDialogProps {
  project: { id: string; name: string };
  onClose: () => void;
}

export function BotProfilesDialog({ project, onClose }: BotProfilesDialogProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [store, setStore] = useState<BotProfileStore>(() => loadProfileStore());
  const [keychain, setKeychain] = useState(false);
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});
  const [secretState, setSecretState] = useState<Record<string, "saved" | "missing">>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    void isBotKeychainAvailable().then((available) => {
      if (active) {
        setKeychain(available);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all(
      store.profiles.map(async (profile) => ({
        id: profile.id,
        has: await hasBotSecret(project.id, profile.id),
      })),
    ).then((states) => {
      if (active) {
        setSecretState(
          Object.fromEntries(states.map((item) => [item.id, item.has ? "saved" : "missing"])),
        );
      }
    });
    return () => {
      active = false;
    };
  }, [store.profiles, project.id, message]);

  function commit(next: BotProfileStore) {
    setStore(next);
    saveProfileStore(next);
  }

  function updateStore(updater: (current: BotProfileStore) => BotProfileStore) {
    commit(updater(store));
  }

  async function saveSecret(profileId: string) {
    setError(null);
    setMessage(null);
    const secret = secretInputs[profileId] ?? "";
    const result = await saveBotSecret(project.id, profileId, secret);
    if (!result.ok) {
      setError(
        t.botProfiles.secretErrors[result.error as keyof typeof t.botProfiles.secretErrors] ??
          t.botProfiles.secretErrors.failed,
      );
      return;
    }
    setSecretInputs((current) => ({ ...current, [profileId]: "" }));
    setSecretState((current) => ({ ...current, [profileId]: "saved" }));
    setMessage(t.botProfiles.secretSaved);
  }

  async function removeSecret(profileId: string) {
    setError(null);
    setMessage(null);
    const result = await deleteBotSecret(project.id, profileId);
    if (!result.ok) {
      setError(t.botProfiles.secretErrors.failed);
      return;
    }
    setSecretState((current) => ({ ...current, [profileId]: "missing" }));
    setMessage(t.botProfiles.secretDeleted);
  }

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel bot-profiles-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bot-profiles-title"
        aria-describedby="bot-profiles-subtitle"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="bot-profiles-title">{t.botProfiles.title}</h2>
            <p id="bot-profiles-subtitle" className="panel-subtitle">
              {interpolate(t.botProfiles.subtitle, { name: project.name })}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.botProfiles.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="advanced-panel-body bot-profiles-body">
          <div className="bot-profiles-toolbar">
            <p className="field-hint">
              {keychain ? t.botProfiles.keychainReady : t.botProfiles.keychainUnavailable}
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => updateStore(addBotProfile)}
            >
              <Icon name="new" size={17} />
              <span>{t.botProfiles.addProfile}</span>
            </button>
          </div>

          {message ? (
            <p className="backup-status backup-ok" role="status">
              {message}
            </p>
          ) : null}
          {error ? (
            <p className="backup-status backup-bad" role="alert">
              {error}
            </p>
          ) : null}

          {store.profiles.length === 0 ? (
            <p className="side-empty">{t.botProfiles.empty}</p>
          ) : (
            <div className="bot-profile-list">
              {store.profiles.map((profile) => {
                const selfInvalid = validateProfileDraft(profile);
                return (
                  <article
                    key={profile.id}
                    className={`bot-profile-card${store.activeId === profile.id ? " is-active" : ""}`}
                    aria-label={profile.name || t.botProfiles.unnamed}
                  >
                    <div className="bot-profile-header">
                      <label className="sim-toggle">
                        <input
                          type="radio"
                          name="active-bot-profile"
                          checked={store.activeId === profile.id}
                          onChange={() =>
                            updateStore((current) => setActiveBotProfile(current, profile.id))
                          }
                        />
                        <span>{t.botProfiles.active}</span>
                      </label>
                      <button
                        type="button"
                        className="icon-button small-icon-button"
                        aria-label={`${t.botProfiles.removeProfile} ${profile.name}`}
                        onClick={() =>
                          updateStore((current) => removeBotProfile(current, profile.id))
                        }
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </div>
                    <div className="backup-grid">
                      <div className="field">
                        <label htmlFor={`bot-name-${profile.id}`}>{t.botProfiles.name}</label>
                        <input
                          id={`bot-name-${profile.id}`}
                          type="text"
                          maxLength={60}
                          value={profile.name}
                          onChange={(event) =>
                            updateStore((current) =>
                              updateBotProfile(current, profile.id, { name: event.target.value }),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`bot-user-${profile.id}`}>{t.botProfiles.username}</label>
                        <input
                          id={`bot-user-${profile.id}`}
                          type="text"
                          dir="ltr"
                          maxLength={80}
                          value={profile.username}
                          onChange={(event) =>
                            updateStore((current) =>
                              updateBotProfile(current, profile.id, {
                                username: event.target.value,
                              }),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`bot-env-${profile.id}`}>{t.botProfiles.tokenEnv}</label>
                        <input
                          id={`bot-env-${profile.id}`}
                          type="text"
                          dir="ltr"
                          value={profile.tokenEnv}
                          onChange={(event) =>
                            updateStore((current) =>
                              updateBotProfile(current, profile.id, {
                                tokenEnv: event.target.value,
                              }),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`bot-webhook-${profile.id}`}>
                          {t.botProfiles.webhookUrl}
                        </label>
                        <input
                          id={`bot-webhook-${profile.id}`}
                          type="url"
                          dir="ltr"
                          value={profile.webhookUrl}
                          placeholder="https://bot.example.com/telegram"
                          onChange={(event) =>
                            updateStore((current) =>
                              updateBotProfile(current, profile.id, {
                                webhookUrl: event.target.value,
                              }),
                            )
                          }
                        />
                      </div>
                    </div>
                    {selfInvalid ? (
                      <p className="backup-status backup-bad" role="alert">
                        {t.botProfiles.invalid[selfInvalid as keyof typeof t.botProfiles.invalid]}
                      </p>
                    ) : null}
                    <div className="bot-secret-row">
                      <div className="field">
                        <label htmlFor={`bot-secret-${profile.id}`}>{t.botProfiles.secret}</label>
                        <input
                          id={`bot-secret-${profile.id}`}
                          type="password"
                          autoComplete="off"
                          value={secretInputs[profile.id] ?? ""}
                          placeholder={t.botProfiles.secretPlaceholder}
                          onChange={(event) =>
                            setSecretInputs((current) => ({
                              ...current,
                              [profile.id]: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <span
                        className={`status-pill ${secretState[profile.id] === "saved" ? "status-ok" : "status-neutral"}`}
                      >
                        {secretState[profile.id] === "saved"
                          ? t.botProfiles.secretSavedBadge
                          : t.botProfiles.secretMissing}
                      </span>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => void saveSecret(profile.id)}
                      >
                        {t.botProfiles.saveSecret}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => void removeSecret(profile.id)}
                      >
                        {t.botProfiles.deleteSecret}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.botProfiles.close}
          </button>
        </div>
      </div>
    </div>
  );
}
