import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import {
  addFleetBot,
  loadFleetStore,
  normalizeFleetBot,
  normalizeWhiteLabel,
  removeFleetBot,
  roleCan,
  routeCrossBotEvent,
  saveFleetStore,
  validateCrossBotEvent,
  whiteLabelCss,
  type FleetStore,
  type TeamAction,
  type TeamRole,
} from "../fleet/model";
import { interpolate, useI18n } from "../i18n";

export function FleetDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [store, setStore] = useState<FleetStore>(() => loadFleetStore());
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [env, setEnv] = useState("BOT_TOKEN");
  const [db, setDb] = useState("fleet-main");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [eventName, setEventName] = useState("order.paid");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [routeTargets, setRouteTargets] = useState<string | null>(null);
  const [brandName, setBrandName] = useState(store.whiteLabel.studioName);
  const [accent, setAccent] = useState(store.whiteLabel.accent);
  const [support, setSupport] = useState(store.whiteLabel.supportUrl);

  useEffect(() => closeRef.current?.focus(), []);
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

  function commit(next: FleetStore) {
    setStore(next);
    saveFleetStore(next);
  }
  const perms = t.fleet as unknown as Record<string, string>;
  const roles: TeamRole[] = ["owner", "admin", "builder", "viewer"];
  const actions: TeamAction[] = [
    "editBlocks",
    "export",
    "deploy",
    "manageBots",
    "manageMembers",
    "viewAnalytics",
  ];
  const actionLabel = (action: TeamAction) =>
    perms[`perm${action.charAt(0).toUpperCase()}${action.slice(1)}`] ?? action;
  const roleLabel = (role: TeamRole) =>
    perms[`role${role.charAt(0).toUpperCase()}${role.slice(1)}`] ?? role;

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel channel-ops-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fleet-title"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="fleet-title">{t.fleet.title}</h2>
            <p className="panel-subtitle">{t.fleet.subtitle}</p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.fleet.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="advanced-panel-body channel-ops-body">
          <section className="commerce-card">
            <div className="field">
              <label htmlFor="fleet-role">{t.fleet.roleLabel}</label>
              <select
                id="fleet-role"
                value={store.role}
                onChange={(event) => commit({ ...store, role: event.target.value as TeamRole })}
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {roleLabel(role)}
                  </option>
                ))}
              </select>
            </div>
            <h3>{t.fleet.permsTitle}</h3>
            <ul className="pack-step-list">
              {actions.map((action) => (
                <li key={action}>
                  {roleCan(store.role, action) ? "✓" : "—"} {actionLabel(action)}
                </li>
              ))}
            </ul>
          </section>
          <section className="commerce-card">
            <h3>{t.fleet.botsTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="fleet-name">{t.fleet.nameLabel}</label>
                <input
                  id="fleet-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fleet-user">{t.fleet.usernameLabel}</label>
                <input
                  id="fleet-user"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fleet-env">{t.fleet.envLabel}</label>
                <input
                  id="fleet-env"
                  dir="ltr"
                  value={env}
                  onChange={(event) => setEnv(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fleet-db">{t.fleet.dbLabel}</label>
                <input
                  id="fleet-db"
                  dir="ltr"
                  value={db}
                  onChange={(event) => setDb(event.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                setError(null);
                setMessage(null);
                const bot = normalizeFleetBot({
                  name,
                  username,
                  tokenEnv: env,
                  sharedDatabase: db,
                });
                if (!bot) {
                  setError(t.fleet.invalidBot);
                  return;
                }
                const result = addFleetBot(store, bot);
                if (!result.ok) {
                  setError(t.fleet.invalidBot);
                  return;
                }
                commit(result.store);
                setName("");
                setUsername("");
                setFromId(store.bots[0]?.id ?? bot.id);
              }}
            >
              {t.fleet.addBot}
            </button>
            {error ? (
              <p className="backup-status backup-bad" role="alert">
                {error}
              </p>
            ) : null}
            {message ? (
              <p className="backup-status backup-ok" role="status">
                {message}
              </p>
            ) : null}
            {store.bots.length === 0 ? (
              <p className="side-empty">{t.fleet.botsEmpty}</p>
            ) : (
              <ul className="pack-list">
                {store.bots.map((bot) => (
                  <li key={bot.id} className="pack-card">
                    <div>
                      <strong>{bot.name}</strong>
                      <small>
                        @{bot.username || "bot"} · {bot.tokenEnv} · {bot.sharedDatabase}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => commit(removeFleetBot(store, bot.id))}
                    >
                      {t.fleet.remove}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="commerce-card">
            <h3>{t.fleet.eventsTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="fleet-from">{t.fleet.fromLabel}</label>
                <select
                  id="fleet-from"
                  value={fromId}
                  onChange={(event) => setFromId(event.target.value)}
                >
                  {store.bots.map((bot) => (
                    <option key={bot.id} value={bot.id}>
                      {bot.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fleet-to">{t.fleet.toLabel}</label>
                <select
                  id="fleet-to"
                  value={toId}
                  onChange={(event) => setToId(event.target.value)}
                >
                  {store.bots.map((bot) => (
                    <option key={bot.id} value={bot.id}>
                      {bot.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fleet-event">{t.fleet.eventLabel}</label>
                <input
                  id="fleet-event"
                  dir="ltr"
                  value={eventName}
                  onChange={(event) => setEventName(event.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setError(null);
                const result = validateCrossBotEvent(store, {
                  fromBotId: fromId,
                  toBotId: toId,
                  event: eventName,
                });
                if (!result.ok) {
                  setError(t.fleet.invalidEvent);
                  return;
                }
                commit(result.store);
              }}
            >
              {t.fleet.addEvent}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                const targets = routeCrossBotEvent(store, fromId, eventName, "payload").targets;
                const names = targets.map(
                  (id) => store.bots.find((bot) => bot.id === id)?.name ?? id,
                );
                setRouteTargets(
                  interpolate(t.fleet.routeResult, { targets: names.join(", ") || "—" }),
                );
              }}
            >
              {t.fleet.routeTest}
            </button>
            {routeTargets ? (
              <p className="field-hint" role="status">
                {routeTargets}
              </p>
            ) : null}
            {store.events.length === 0 ? (
              <p className="side-empty">{t.fleet.eventsEmpty}</p>
            ) : (
              <ul className="pack-step-list">
                {store.events.map((event) => (
                  <li key={event.id}>
                    {event.event}: {event.fromBotId} → {event.toBotId}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="commerce-card">
            <h3>{t.fleet.whiteLabelTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="fleet-brand">{t.fleet.studioName}</label>
                <input
                  id="fleet-brand"
                  value={brandName}
                  onChange={(event) => setBrandName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fleet-accent">{t.fleet.accent}</label>
                <input
                  id="fleet-accent"
                  dir="ltr"
                  value={accent}
                  onChange={(event) => setAccent(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="fleet-support">{t.fleet.supportUrl}</label>
                <input
                  id="fleet-support"
                  dir="ltr"
                  value={support}
                  onChange={(event) => setSupport(event.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                const whiteLabel = normalizeWhiteLabel({
                  studioName: brandName,
                  accent,
                  supportUrl: support,
                });
                commit({ ...store, whiteLabel });
                setMessage(t.fleet.brandSaved);
              }}
            >
              {t.fleet.saveBrand}
            </button>
            <pre className="commerce-invoice" dir="ltr">
              {whiteLabelCss(store.whiteLabel)}
            </pre>
          </section>
        </div>
        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.fleet.close}
          </button>
        </div>
      </div>
    </div>
  );
}
