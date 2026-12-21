import { useMemo, useRef, useState, type ChangeEvent } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { loadProjectDocument } from "../project-file";
import type { ProjectSummary } from "../projects";
import {
  COMMUNITY_ITEMS_KEY,
  COMMUNITY_RATINGS_KEY,
  averageRating,
  createTemplatePackage,
  loadCommunityItems,
  loadCommunityRatings,
  rateItem,
  saveCommunityItems,
  saveCommunityRatings,
  scanSharedText,
  serializeTemplatePackage,
  slugId,
  type CommunityRatings,
  type CommunityScanError,
  type ItemRating,
  type StoredCommunityItem,
  type TemplatePackage,
} from "../community/model";
import { templateIr } from "../templates";
import { PageHeader } from "./PageHeader";

interface CommunityViewProps {
  onBack: () => void;
  projects: readonly ProjectSummary[];
  onUseTemplate: (pkg: TemplatePackage) => void;
  onInstallPlugin: (rawText: string) => { ok: boolean; errors: string[] };
}

interface CuratedSeed {
  id: string;
  templateId: string;
  nameKey:
    | "curatedWelcomeName"
    | "curatedQuizName"
    | "curatedShopName"
    | "curatedGameName"
    | "curatedAiName";
  descriptionKey:
    | "curatedWelcomeDescription"
    | "curatedQuizDescription"
    | "curatedShopDescription"
    | "curatedGameDescription"
    | "curatedAiDescription";
  author: string;
  seed: ItemRating;
}

const CURATED: readonly CuratedSeed[] = [
  {
    id: "community-welcome",
    templateId: "welcome",
    nameKey: "curatedWelcomeName",
    descriptionKey: "curatedWelcomeDescription",
    author: "BotForge team",
    seed: { total: 19, count: 4 },
  },
  {
    id: "community-quiz",
    templateId: "quiz-game",
    nameKey: "curatedQuizName",
    descriptionKey: "curatedQuizDescription",
    author: "Mina from the community",
    seed: { total: 14, count: 3 },
  },
  {
    id: "community-shop",
    templateId: "shop-store",
    nameKey: "curatedShopName",
    descriptionKey: "curatedShopDescription",
    author: "Ali from the community",
    seed: { total: 13, count: 3 },
  },
  {
    id: "community-game2d",
    templateId: "game2d-demo",
    nameKey: "curatedGameName",
    descriptionKey: "curatedGameDescription",
    author: "Sprite club",
    seed: { total: 9, count: 2 },
  },
  {
    id: "community-ai",
    templateId: "ai-assistant",
    nameKey: "curatedAiName",
    descriptionKey: "curatedAiDescription",
    author: "BotForge team",
    seed: { total: 8, count: 2 },
  },
];

function errorText(error: CommunityScanError, messages: ReturnType<typeof useI18n>["t"]): string {
  const codes = messages.community.errorCodes as unknown as Record<string, string>;
  const base = codes[error.code] ?? error.code;
  return error.detail ? `${base} (${error.detail})` : base;
}

export function CommunityView({
  onBack,
  projects,
  onUseTemplate,
  onInstallPlugin,
}: CommunityViewProps) {
  const { t, number, locale } = useI18n();
  const [localItems, setLocalItems] = useState<StoredCommunityItem[]>(() => loadCommunityItems());
  const [ratings, setRatings] = useState<CommunityRatings>(() => loadCommunityRatings());
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [author, setAuthor] = useState("");
  const [description, setDescription] = useState("");
  const [shareErrors, setShareErrors] = useState<CommunityScanError[]>([]);
  const [sharePreview, setSharePreview] = useState<TemplatePackage | null>(null);
  const [importText, setImportText] = useState("");
  const [importErrors, setImportErrors] = useState<CommunityScanError[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const curatedPackages = useMemo(() => {
    const result: TemplatePackage[] = [];
    for (const seed of CURATED) {
      const ir = templateIr(seed.templateId);
      if (!ir) {
        continue;
      }
      result.push({
        format: "botforge.template.v1",
        id: seed.id,
        name: t.community[seed.nameKey],
        description: t.community[seed.descriptionKey],
        author: seed.author,
        version: "1.0.0",
        license: "MIT OR Apache-2.0",
        tags: [t.community.tagStarter, "community"],
        ir,
      });
    }
    return result;
  }, [t]);

  function persistItems(next: StoredCommunityItem[]) {
    setLocalItems(next);
    saveCommunityItems(next);
  }

  function handleRate(itemId: string, stars: number, seed?: ItemRating) {
    const next = rateItem(ratings, itemId, stars, seed);
    setRatings(next);
    saveCommunityRatings(next);
  }

  function handleSharePrepare() {
    setShareErrors([]);
    setSharePreview(null);
    setStatus(null);
    const project = projects.find((item) => item.id === projectId);
    if (!project) {
      setShareErrors([{ code: "invalid-fields", detail: "project" }]);
      return;
    }
    const loaded = loadProjectDocument(project.id);
    if (loaded.status !== "ok") {
      setShareErrors([{ code: "invalid-fields", detail: "project-document" }]);
      return;
    }
    const result = createTemplatePackage(loaded.file.ir, {
      id: slugId(project.name),
      name: project.name,
      description:
        description.trim().length > 0 ? description.trim() : t.community.defaultShareDescription,
      author: author.trim().length > 0 ? author.trim() : t.community.defaultAuthor,
      version: "1.0.0",
      license: "MIT OR Apache-2.0",
      tags: ["community"],
    });
    if (!result.package) {
      setShareErrors(result.result.errors);
      return;
    }
    setSharePreview(result.package);
  }

  function handleShareDownload() {
    if (!sharePreview) {
      return;
    }
    try {
      const blob = new Blob([serializeTemplatePackage(sharePreview)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${sharePreview.id}.botforge-template.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setStatus(t.community.downloadFailed);
    }
  }

  async function handleShareCopy() {
    if (!sharePreview) {
      return;
    }
    try {
      await navigator.clipboard.writeText(serializeTemplatePackage(sharePreview));
      setStatus(t.community.copied);
    } catch {
      setStatus(t.community.copyFailed);
    }
  }

  function handleSharePublish() {
    if (!sharePreview) {
      return;
    }
    const exists = localItems.some(
      (item) => item.kind === "template" && item.package.id === sharePreview.id,
    );
    const next: StoredCommunityItem[] = exists
      ? localItems
      : [
          ...localItems,
          { kind: "template", package: sharePreview, storedAt: new Date().toISOString() },
        ];
    persistItems(next);
    setSharePreview(null);
    setStatus(t.community.published);
  }

  function handleImport() {
    setImportErrors([]);
    setStatus(null);
    const scanned = scanSharedText(importText);
    if (!scanned.item) {
      setImportErrors(scanned.result.errors);
      return;
    }
    const item = scanned.item;
    const itemId = item.kind === "template" ? item.package.id : `plugin:${item.plugin.id}`;
    const duplicate = localItems.some((existing) =>
      existing.kind === "template" && item.kind === "template"
        ? existing.package.id === itemId
        : existing.kind === "plugin" && item.kind === "plugin"
          ? existing.plugin.id === item.plugin.id
          : false,
    );
    if (!duplicate) {
      const stored: StoredCommunityItem =
        item.kind === "template"
          ? { kind: "template", package: item.package, storedAt: new Date().toISOString() }
          : {
              kind: "plugin",
              plugin: item.plugin,
              raw: item.raw,
              storedAt: new Date().toISOString(),
            };
      persistItems([...localItems, stored]);
    }
    setImportText("");
    setStatus(t.community.imported);
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    try {
      setImportText(await file.text());
      setImportErrors([]);
      setStatus(null);
    } catch {
      setStatus(t.community.fileReadFailed);
    }
  }

  function handleInstallSharedPlugin(item: Extract<StoredCommunityItem, { kind: "plugin" }>) {
    const result = onInstallPlugin(item.raw);
    if (result.ok) {
      setStatus(t.community.pluginInstalled);
    } else {
      setImportErrors(result.errors.map((error) => ({ code: "plugin-invalid", detail: error })));
    }
  }

  const localTemplates = localItems.filter(
    (item): item is Extract<StoredCommunityItem, { kind: "template" }> => item.kind === "template",
  );
  const localPlugins = localItems.filter(
    (item): item is Extract<StoredCommunityItem, { kind: "plugin" }> => item.kind === "plugin",
  );
  const curatedRatings = new Map(CURATED.map((seed) => [seed.id, seed.seed]));

  return (
    <div className="view community-view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.community.eyebrow}
        title={t.community.title}
        subtitle={t.community.subtitle}
      />

      <section className="community-section" aria-labelledby="community-gallery-title">
        <div className="section-heading">
          <div>
            <h2 id="community-gallery-title">{t.community.galleryTitle}</h2>
            <p>{t.community.gallerySubtitle}</p>
          </div>
        </div>
        <div className="starter-grid">
          {curatedPackages.map((pkg) => {
            const seed = curatedRatings.get(pkg.id);
            const rating = ratings[pkg.id] ?? seed;
            const average = averageRating(rating);
            return (
              <article key={pkg.id} className="starter-card community-card">
                <div className="community-card-top">
                  <span className="card-icon tone-messages" aria-hidden="true">
                    <Icon name="template" size={26} />
                  </span>
                  <span className="status-pill status-ok">{t.community.templateBadge}</span>
                </div>
                <h3>{pkg.name}</h3>
                <p>{pkg.description}</p>
                <small className="community-author">{pkg.author}</small>
                <div className="community-rating" aria-label={t.community.rateGroup}>
                  <strong>
                    {rating && rating.count > 0
                      ? interpolate(t.community.ratingSummary, {
                          average: number(average),
                          count: number(rating.count),
                        })
                      : t.community.noRating}
                  </strong>
                  <div className="rating-buttons" role="group" aria-label={t.community.rateGroup}>
                    {[1, 2, 3, 4, 5].map((stars) => (
                      <button
                        key={stars}
                        type="button"
                        className={`rating-star${rating?.mine === stars ? " active" : ""}`}
                        onClick={() => handleRate(pkg.id, stars, seed)}
                        aria-label={interpolate(t.community.rateLabel, {
                          stars: number(stars),
                          name: pkg.name,
                        })}
                        aria-pressed={rating?.mine === stars}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => onUseTemplate(pkg)}
                  aria-label={interpolate(t.community.useTemplateLabel, { name: pkg.name })}
                >
                  <span>{t.community.useTemplate}</span>
                  <Icon name="arrow" size={18} className="icon-forward" />
                </button>
              </article>
            );
          })}

          {localTemplates.map((item) => {
            const rating = ratings[item.package.id];
            return (
              <article key={item.package.id} className="starter-card community-card">
                <div className="community-card-top">
                  <span className="card-icon tone-games-economy" aria-hidden="true">
                    <Icon name="sparkles" size={26} />
                  </span>
                  <span className="status-pill status-neutral">{t.community.localBadge}</span>
                </div>
                <h3>{item.package.name}</h3>
                <p>{item.package.description}</p>
                <small className="community-author">{item.package.author}</small>
                <div className="community-rating">
                  <strong>
                    {rating && rating.count > 0
                      ? interpolate(t.community.ratingSummary, {
                          average: number(averageRating(rating)),
                          count: number(rating.count),
                        })
                      : t.community.noRating}
                  </strong>
                  <div className="rating-buttons" role="group" aria-label={t.community.rateGroup}>
                    {[1, 2, 3, 4, 5].map((stars) => (
                      <button
                        key={stars}
                        type="button"
                        className={`rating-star${rating?.mine === stars ? " active" : ""}`}
                        onClick={() => handleRate(item.package.id, stars)}
                        aria-label={interpolate(t.community.rateLabel, {
                          stars: number(stars),
                          name: item.package.name,
                        })}
                        aria-pressed={rating?.mine === stars}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => onUseTemplate(item.package)}
                  aria-label={interpolate(t.community.useTemplateLabel, {
                    name: item.package.name,
                  })}
                >
                  <span>{t.community.useTemplate}</span>
                  <Icon name="arrow" size={18} className="icon-forward" />
                </button>
              </article>
            );
          })}

          {localPlugins.map((item) => (
            <article key={item.plugin.id} className="starter-card community-card">
              <div className="community-card-top">
                <span className="card-icon tone-discord" aria-hidden="true">
                  <Icon name="sparkles" size={26} />
                </span>
                <span className="status-pill status-warning">{t.community.pluginBadge}</span>
              </div>
              <h3>{item.plugin.name}</h3>
              <p>{item.plugin.description}</p>
              <small className="community-author">{item.plugin.author}</small>
              <button
                type="button"
                className="primary-button"
                onClick={() => handleInstallSharedPlugin(item)}
              >
                <span>{t.community.installPlugin}</span>
                <Icon name="check" size={18} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="community-columns">
        <section className="panel community-panel" aria-labelledby="community-share-title">
          <h2 id="community-share-title">{t.community.shareTitle}</h2>
          <p className="field-hint">{t.community.shareSubtitle}</p>
          {projects.length === 0 ? (
            <p className="side-empty">{t.community.noProjects}</p>
          ) : (
            <>
              <div className="field">
                <label htmlFor="share-project">{t.community.projectLabel}</label>
                <select
                  id="share-project"
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="share-author">{t.community.authorLabel}</label>
                <input
                  id="share-author"
                  value={author}
                  onChange={(event) => setAuthor(event.target.value)}
                  placeholder={t.community.defaultAuthor}
                  maxLength={80}
                />
              </div>
              <div className="field">
                <label htmlFor="share-description">{t.community.descriptionLabel}</label>
                <input
                  id="share-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t.community.defaultShareDescription}
                  maxLength={400}
                />
              </div>
              <button type="button" className="primary-button" onClick={handleSharePrepare}>
                <Icon name="check" size={18} />
                <span>{t.community.prepare}</span>
              </button>
            </>
          )}
          {shareErrors.length > 0 ? (
            <div className="editor-alert editor-alert-error" role="alert">
              <div>
                <strong>{t.community.shareBlocked}</strong>
                <ul className="pack-error-list">
                  {shareErrors.map((error, index) => (
                    <li key={`${error.code}-${index}`}>{errorText(error, t)}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
          {sharePreview ? (
            <div className="share-preview">
              <h3>{t.community.shareReady}</h3>
              <p className="field-hint">{t.community.shareSafeNote}</p>
              <textarea
                readOnly
                rows={7}
                dir="ltr"
                aria-label={t.community.sharePreviewLabel}
                value={serializeTemplatePackage(sharePreview)}
              />
              <div className="pack-dialog-actions">
                <button type="button" className="secondary-button" onClick={handleShareDownload}>
                  <Icon name="save" size={17} />
                  <span>{t.community.download}</span>
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleShareCopy()}
                >
                  <Icon name="copy" size={17} />
                  <span>{t.community.copy}</span>
                </button>
                <button type="button" className="primary-button" onClick={handleSharePublish}>
                  <Icon name="sparkles" size={17} />
                  <span>{t.community.publish}</span>
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="panel community-panel" aria-labelledby="community-import-title">
          <h2 id="community-import-title">{t.community.importTitle}</h2>
          <p className="field-hint">{t.community.importSubtitle}</p>
          <div className="field">
            <label htmlFor="community-import">{t.community.importLabel}</label>
            <textarea
              id="community-import"
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
              placeholder={t.community.importPlaceholder}
              rows={8}
              dir="ltr"
            />
          </div>
          <div className="pack-dialog-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => fileRef.current?.click()}
            >
              <Icon name="folder" size={17} />
              <span>{t.community.importFile}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              tabIndex={-1}
              aria-label={t.community.importFile}
              onChange={(event) => void handleImportFile(event)}
            />
            <button type="button" className="primary-button" onClick={handleImport}>
              <Icon name="check" size={18} />
              <span>{t.community.scanImport}</span>
            </button>
          </div>
          {importErrors.length > 0 ? (
            <div className="editor-alert editor-alert-error" role="alert">
              <div>
                <strong>{t.community.importBlocked}</strong>
                <ul className="pack-error-list">
                  {importErrors.map((error, index) => (
                    <li key={`${error.code}-${index}`}>{errorText(error, t)}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
          {status ? (
            <div className="editor-alert editor-alert-info" role="status">
              <p>{status}</p>
            </div>
          ) : null}
        </section>
      </div>

      <section className="community-section" aria-labelledby="community-showcase-title">
        <div className="section-heading">
          <div>
            <h2 id="community-showcase-title">{t.community.showcaseTitle}</h2>
            <p>{t.community.showcaseSubtitle}</p>
          </div>
        </div>
        <div className="showcase-grid">
          <article className="showcase-card">
            <h3>{t.community.showcase1Title}</h3>
            <p>{t.community.showcase1Text}</p>
          </article>
          <article className="showcase-card">
            <h3>{t.community.showcase2Title}</h3>
            <p>{t.community.showcase2Text}</p>
          </article>
          <article className="showcase-card challenge-card">
            <p className="eyebrow">{t.community.challengeEyebrow}</p>
            <h3>{t.community.challengeTitle}</h3>
            <p>{t.community.challengeText}</p>
          </article>
        </div>
      </section>

      <section className="panel governance-card" aria-labelledby="community-governance-title">
        <h2 id="community-governance-title">{t.community.governanceTitle}</h2>
        <p>{t.community.governanceText}</p>
        <div className="governance-links">
          <a
            href="https://github.com/khiyarusa/botforge-studio/blob/main/COMMUNITY.md"
            target="_blank"
            rel="noreferrer"
          >
            {t.community.linkGuide}
          </a>
          <a
            href="https://github.com/khiyarusa/botforge-studio/issues?q=is%3Aissue+label%3A%22good+first+issue%22"
            target="_blank"
            rel="noreferrer"
          >
            {t.community.linkGoodFirst}
          </a>
          <a
            href="https://github.com/khiyarusa/botforge-studio/blob/main/CONTRIBUTING.md"
            target="_blank"
            rel="noreferrer"
          >
            {t.community.linkContributing}
          </a>
          <a
            href="https://github.com/khiyarusa/botforge-studio/blob/main/DECISIONS.md"
            target="_blank"
            rel="noreferrer"
          >
            {t.community.linkDecisions}
          </a>
        </div>
        <p className="field-hint">
          {interpolate(t.community.storageNote, {
            locale,
            key: `${COMMUNITY_ITEMS_KEY} / ${COMMUNITY_RATINGS_KEY}`,
          })}
        </p>
      </section>
    </div>
  );
}
