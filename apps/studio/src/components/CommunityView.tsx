import { useMemo, useRef, useState, type ChangeEvent } from "react";

import { verifyPluginSignature, type PluginSignatureStatus } from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { loadProjectDocument } from "../project-file";
import type { ProjectSummary } from "../projects";
import {
  COMMUNITY_ITEMS_KEY,
  COMMUNITY_RATINGS_KEY,
  LICENSE_OPTIONS,
  averageRating,
  createScanReport,
  createTemplatePackage,
  loadCommunityItems,
  loadCommunityRatings,
  saveCommunityItems,
  saveCommunityRatings,
  scanSharedText,
  serializeTemplatePackage,
  slugId,
  templatePermissions,
  verifyTemplateSignature,
  type CommunityRatings,
  type CommunityScanError,
  type CommunityScanReport,
  type ItemRating,
  type SharedItem,
  type StoredCommunityItem,
  type TemplatePackage,
  type TemplatePermission,
} from "../community/model";
import {
  blockCommunityItem,
  lineageCredit,
  lineageForSource,
  loadBlockedItems,
  loadCommunityReviews,
  loadModerationState,
  loadRateLimitLog,
  loadTrustedUnsigned,
  pendingReports,
  rateItemWithLimit,
  reportCommunityItem,
  resolveModerationReport,
  saveBlockedItems,
  saveCommunityReviews,
  saveModerationState,
  saveRateLimitLog,
  saveTrustedUnsigned,
  submitReview,
  visibleReviews,
  hideReview,
  isItemBlocked,
  type BlockedItems,
  type CommunityReviews,
  type ModerationAction,
  type ModerationState,
  type RateLimitLog,
  type ReportReason,
} from "../community/trust";
import { buildGitHubShowcaseExport, featuredTemplates } from "../community/showcase";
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
  const [license, setLicense] = useState("MIT OR Apache-2.0");
  const [shareTrusted, setShareTrusted] = useState(false);
  const [trustedUnsigned, setTrustedUnsigned] = useState<string[]>(() => loadTrustedUnsigned());
  const [reviews, setReviews] = useState<CommunityReviews>(() => loadCommunityReviews());
  const [rateLog, setRateLog] = useState<RateLimitLog>(() => loadRateLimitLog());
  const [moderation, setModeration] = useState<ModerationState>(() => loadModerationState());
  const [blocked, setBlocked] = useState<BlockedItems>(() => loadBlockedItems());
  const [pendingTemplate, setPendingTemplate] = useState<{
    pkg: TemplatePackage;
    official: boolean;
    signatureStatus: PluginSignatureStatus | "official";
    permissions: TemplatePermission[];
    scan?: CommunityScanReport;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    item: SharedItem;
    signatureStatus: PluginSignatureStatus;
    scan: CommunityScanReport;
    permissions: string[];
  } | null>(null);
  const [pendingPlugin, setPendingPlugin] = useState<{
    item: Extract<StoredCommunityItem, { kind: "plugin" }>;
    signatureStatus: PluginSignatureStatus;
  } | null>(null);
  const [trustChecked, setTrustChecked] = useState(false);
  const [reviewItemId, setReviewItemId] = useState(CURATED[0]?.id ?? "");
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewAuthor, setReviewAuthor] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>("spam");
  const [reportDetail, setReportDetail] = useState("");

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
    const next = rateItemWithLimit(ratings, rateLog, itemId, stars, seed);
    setRateLog(next.rateLog);
    saveRateLimitLog(next.rateLog);
    if (!next.ok) {
      setStatus(t.community.reviewErrors["rating-rate-limited"]);
      return;
    }
    setRatings(next.ratings);
    saveCommunityRatings(next.ratings);
    setStatus(null);
  }

  function trustKeyFor(item: SharedItem): string {
    return item.kind === "template" ? `template:${item.package.id}` : `plugin:${item.plugin.id}`;
  }

  function rememberTrusted(key: string) {
    if (trustedUnsigned.includes(key)) return;
    const next = [...trustedUnsigned, key];
    setTrustedUnsigned(next);
    saveTrustedUnsigned(next);
  }

  function handleSharePrepare() {
    setShareErrors([]);
    setSharePreview(null);
    setShareTrusted(false);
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
    const lineage = lineageForSource(project, [
      ...curatedPackages,
      ...localTemplates.map((item) => item.package),
    ]);
    const result = createTemplatePackage(loaded.file.ir, {
      id: slugId(project.name),
      name: project.name,
      description:
        description.trim().length > 0 ? description.trim() : t.community.defaultShareDescription,
      author: author.trim().length > 0 ? author.trim() : t.community.defaultAuthor,
      version: "1.0.0",
      license,
      tags: ["community"],
      ...(lineage ? { lineage } : {}),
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
    if (!sharePreview || !shareTrusted) {
      return;
    }
    const scan = scanSharedText(serializeTemplatePackage(sharePreview));
    if (!scan.result.ok || !scan.item) {
      setShareErrors(scan.result.errors);
      return;
    }
    const report = createScanReport(scan.result);
    let trusted: string | undefined;
    if (!sharePreview.signature) {
      trusted = new Date().toISOString();
      rememberTrusted(`template:${sharePreview.id}`);
    }
    const exists = localItems.some(
      (item) => item.kind === "template" && item.package.id === sharePreview.id,
    );
    const next: StoredCommunityItem[] = exists
      ? localItems
      : [
          ...localItems,
          {
            kind: "template",
            package: sharePreview,
            storedAt: new Date().toISOString(),
            scan: report,
            ...(trusted ? { trustedUnsigned: trusted } : {}),
          },
        ];
    persistItems(next);
    setSharePreview(null);
    setShareTrusted(false);
    setStatus(t.community.published);
  }

  function handleGitHubExport() {
    if (!sharePreview) return;
    try {
      const bundle = buildGitHubShowcaseExport(sharePreview);
      if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        const blob = new Blob([bundle.zip as unknown as BlobPart], { type: "application/zip" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = bundle.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }
      if (typeof window.open === "function") {
        window.open(bundle.issueUrl, "_blank", "noopener,noreferrer");
      }
      setStatus(t.community.githubExported);
    } catch {
      setStatus(t.community.githubExportFailed);
    }
  }

  async function handleImport() {
    setImportErrors([]);
    setStatus(null);
    setPendingImport(null);
    const scanned = scanSharedText(importText);
    if (!scanned.item) {
      setImportErrors(scanned.result.errors);
      return;
    }
    const item = scanned.item;
    const signatureStatus: PluginSignatureStatus =
      item.kind === "template"
        ? await verifyTemplateSignature(item.package)
        : await verifyPluginSignature(item.plugin);
    if (signatureStatus === "invalid" || signatureStatus === "unsupported") {
      setImportErrors([{ code: "invalid-signature" }]);
      return;
    }
    const trustKey = trustKeyFor(item);
    setTrustChecked(trustedUnsigned.includes(trustKey));
    setPendingImport({
      item,
      signatureStatus,
      scan: createScanReport(scanned.result),
      permissions:
        item.kind === "template"
          ? templatePermissions(item.package.ir)
          : [...item.plugin.permissions],
    });
  }

  function confirmImport() {
    if (!pendingImport) return;
    const { item, signatureStatus, scan } = pendingImport;
    if (signatureStatus !== "valid" && !trustChecked) return;
    const itemId = item.kind === "template" ? item.package.id : `plugin:${item.plugin.id}`;
    const duplicate = localItems.some((existing) =>
      existing.kind === "template" && item.kind === "template"
        ? existing.package.id === itemId
        : existing.kind === "plugin" && item.kind === "plugin"
          ? existing.plugin.id === item.plugin.id
          : false,
    );
    const trustedKey = trustKeyFor(item);
    if (signatureStatus !== "valid") {
      rememberTrusted(trustedKey);
    }
    if (!duplicate) {
      const trusted = signatureStatus !== "valid" ? new Date().toISOString() : undefined;
      const stored: StoredCommunityItem =
        item.kind === "template"
          ? {
              kind: "template",
              package: item.package,
              storedAt: new Date().toISOString(),
              scan,
              ...(trusted ? { trustedUnsigned: trusted } : {}),
            }
          : {
              kind: "plugin",
              plugin: item.plugin,
              raw: item.raw,
              storedAt: new Date().toISOString(),
              scan,
              ...(trusted ? { trustedUnsigned: trusted } : {}),
            };
      persistItems([...localItems, stored]);
    }
    setImportText("");
    setPendingImport(null);
    setTrustChecked(false);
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

  async function handleInstallSharedPlugin(item: Extract<StoredCommunityItem, { kind: "plugin" }>) {
    setImportErrors([]);
    setStatus(null);
    const scanned = scanSharedText(item.raw);
    if (!scanned.result.ok) {
      setImportErrors(scanned.result.errors);
      return;
    }
    const signatureStatus = await verifyPluginSignature(item.plugin);
    if (signatureStatus === "invalid" || signatureStatus === "unsupported") {
      setImportErrors([{ code: "invalid-signature" }]);
      return;
    }
    const trustKey = `plugin:${item.plugin.id}`;
    setTrustChecked(trustedUnsigned.includes(trustKey));
    setPendingPlugin({ item, signatureStatus });
  }

  function confirmSharedPluginInstall() {
    if (!pendingPlugin) return;
    const { item, signatureStatus } = pendingPlugin;
    if (signatureStatus !== "valid" && !trustChecked) return;
    if (signatureStatus !== "valid") {
      rememberTrusted(`plugin:${item.plugin.id}`);
    }
    const result = onInstallPlugin(item.raw);
    if (result.ok) {
      setPendingPlugin(null);
      setTrustChecked(false);
      setStatus(t.community.pluginInstalled);
    } else {
      setPendingPlugin(null);
      setImportErrors(result.errors.map((error) => ({ code: "plugin-invalid", detail: error })));
    }
  }

  async function requestUseTemplate(pkg: TemplatePackage, official: boolean) {
    setStatus(null);
    setImportErrors([]);
    const signatureStatus = official ? ("official" as const) : await verifyTemplateSignature(pkg);
    if (signatureStatus === "invalid" || signatureStatus === "unsupported") {
      setImportErrors([{ code: "invalid-signature" }]);
      return;
    }
    const stored = localItems.find(
      (item): item is Extract<StoredCommunityItem, { kind: "template" }> =>
        item.kind === "template" && item.package.id === pkg.id,
    );
    setTrustChecked(false);
    setPendingTemplate({
      pkg,
      official,
      signatureStatus,
      permissions: templatePermissions(pkg.ir),
      ...(stored?.scan ? { scan: stored.scan } : {}),
    });
  }

  function confirmUseTemplate() {
    if (!pendingTemplate) return;
    const { pkg, signatureStatus } = pendingTemplate;
    if (signatureStatus !== "valid" && signatureStatus !== "official" && !trustChecked) {
      return;
    }
    if (signatureStatus !== "valid" && signatureStatus !== "official") {
      rememberTrusted(`template:${pkg.id}`);
    }
    setPendingTemplate(null);
    setTrustChecked(false);
    onUseTemplate(pkg);
  }

  function handleReviewSubmit() {
    setReviewError(null);
    setStatus(null);
    const activeId = reviewItemId || curatedPackages[0]?.id || "";
    if (!activeId) return;
    const result = submitReview(
      reviews,
      rateLog,
      {
        itemId: activeId,
        stars: reviewStars,
        text: reviewText,
        author: reviewAuthor,
      },
      blocked,
    );
    if (!result.ok) {
      setReviewError(t.community.reviewErrors[result.error]);
      return;
    }
    setReviews(result.reviews);
    saveCommunityReviews(result.reviews);
    setRateLog(result.rateLog);
    saveRateLimitLog(result.rateLog);
    const seed = curatedRatings.get(activeId);
    const rated = rateItemWithLimit(ratings, result.rateLog, activeId, reviewStars, seed);
    if (rated.ok) {
      setRatings(rated.ratings);
      saveCommunityRatings(rated.ratings);
      setRateLog(rated.rateLog);
      saveRateLimitLog(rated.rateLog);
    }
    setReviewText("");
    setReviewAuthor("");
    setStatus(t.community.reviewSubmitted);
  }

  function handleReportSubmit() {
    if (!reportTarget) return;
    const result = reportCommunityItem(moderation, {
      itemId: reportTarget.id,
      itemName: reportTarget.name,
      reason: reportReason,
      detail: reportDetail,
    });
    if (!result.ok) {
      setStatus(
        result.error === "duplicate" ? t.community.reportDuplicate : t.community.reportError,
      );
      return;
    }
    setModeration(result.state);
    saveModerationState(result.state);
    setReportTarget(null);
    setReportReason("spam");
    setReportDetail("");
    setStatus(t.community.reported);
  }

  function handleModerationAction(reportId: string, action: ModerationAction) {
    const result = resolveModerationReport(moderation, reportId, action);
    if (!result.report) return;
    setModeration(result.state);
    saveModerationState(result.state);
    if (action === "block") {
      const nextBlocked = blockCommunityItem(blocked, result.report.itemId, result.report.reason);
      setBlocked(nextBlocked);
      saveBlockedItems(nextBlocked);
    }
    if (action === "hide" || action === "block") {
      let nextReviews = reviews;
      for (const review of reviews[result.report.itemId] ?? []) {
        if (review.status === "visible") {
          nextReviews = hideReview(nextReviews, result.report.itemId, review.id);
        }
      }
      setReviews(nextReviews);
      saveCommunityReviews(nextReviews);
    }
    const statusKey =
      action === "dismiss"
        ? t.community.moderationStatusDismissed
        : action === "hide"
          ? t.community.moderationStatusHidden
          : t.community.moderationStatusBlocked;
    setStatus(interpolate(t.community.moderationResolved, { status: statusKey }));
  }

  const localTemplates = localItems.filter(
    (item): item is Extract<StoredCommunityItem, { kind: "template" }> => item.kind === "template",
  );
  const localPlugins = localItems.filter(
    (item): item is Extract<StoredCommunityItem, { kind: "plugin" }> => item.kind === "plugin",
  );
  const curatedRatings = new Map(CURATED.map((seed) => [seed.id, seed.seed]));
  const hiddenItemIds = new Set(
    moderation.reports
      .filter((report) => report.status === "hidden" || report.status === "blocked")
      .map((report) => report.itemId),
  );
  const visibleCurated = curatedPackages.filter(
    (pkg) => !hiddenItemIds.has(pkg.id) && !isItemBlocked(blocked, pkg.id),
  );
  const visibleLocalTemplates = localTemplates.filter(
    (item) => !hiddenItemIds.has(item.package.id) && !isItemBlocked(blocked, item.package.id),
  );
  const visibleLocalPlugins = localPlugins.filter(
    (item) => !hiddenItemIds.has(item.plugin.id) && !isItemBlocked(blocked, item.plugin.id),
  );
  const visibleTemplatePackages = [
    ...visibleCurated,
    ...visibleLocalTemplates.map((item) => item.package),
  ];
  const activeReviewId = visibleTemplatePackages.some((pkg) => pkg.id === reviewItemId)
    ? reviewItemId
    : (visibleTemplatePackages[0]?.id ?? "");
  const pendingModeration = pendingReports(moderation);
  const featuredEntries = featuredTemplates().flatMap((entry) => {
    const pkg = visibleCurated.find((candidate) => candidate.id === entry.id);
    return pkg ? [{ ...entry, pkg }] : [];
  });
  const activeReviews = visibleReviews(reviews, activeReviewId);
  const communityText = t.community as unknown as Record<string, string>;
  const trustOpen = Boolean(pendingTemplate || pendingImport || pendingPlugin);
  const trustName = pendingTemplate
    ? pendingTemplate.pkg.name
    : pendingImport
      ? pendingImport.item.kind === "template"
        ? pendingImport.item.package.name
        : pendingImport.item.plugin.name
      : (pendingPlugin?.item.plugin.name ?? "");
  const trustKind = pendingTemplate
    ? "template"
    : pendingImport
      ? pendingImport.item.kind
      : "plugin";
  const trustStatus: PluginSignatureStatus | "official" = pendingTemplate
    ? pendingTemplate.signatureStatus
    : pendingImport
      ? pendingImport.signatureStatus
      : (pendingPlugin?.signatureStatus ?? "unsigned");
  const trustPermissions: readonly string[] = pendingTemplate
    ? pendingTemplate.permissions
    : pendingImport
      ? pendingImport.permissions
      : (pendingPlugin?.item.plugin.permissions ?? []);
  const trustKeyId =
    pendingTemplate?.pkg.signature?.keyId ??
    (pendingImport?.item.kind === "template"
      ? pendingImport.item.package.signature?.keyId
      : pendingImport?.item.kind === "plugin"
        ? pendingImport.item.plugin.signature?.keyId
        : pendingPlugin?.item.plugin.signature?.keyId) ??
    "";
  const trustScan = pendingTemplate
    ? pendingTemplate.scan
    : pendingImport
      ? pendingImport.scan
      : pendingPlugin?.item.scan;
  const trustNeedsCheckbox = trustStatus !== "valid" && trustStatus !== "official";
  const trustCanConfirm = !trustNeedsCheckbox || trustChecked;
  const trustLineage = pendingTemplate?.pkg.lineage;

  function signatureText(status: PluginSignatureStatus | "official", keyId: string): string {
    switch (status) {
      case "official":
        return t.community.signatureOfficial;
      case "valid":
        return interpolate(t.community.signatureValid, { keyId });
      case "invalid":
        return t.community.signatureInvalid;
      case "unknown-key":
        return interpolate(t.community.signatureUnknown, { keyId });
      case "unsupported":
        return t.community.signatureUnsupported;
      default:
        return t.community.signatureUnsigned;
    }
  }

  function permissionText(permission: string): string {
    const key = `permission${permission.charAt(0).toUpperCase()}${permission.slice(1)}`;
    return communityText[key] ?? permission;
  }

  function reasonText(reason: ReportReason): string {
    const key = `reportReason${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;
    return communityText[key] ?? reason;
  }

  function confirmTrust() {
    if (pendingTemplate) {
      confirmUseTemplate();
    } else if (pendingImport) {
      confirmImport();
    } else if (pendingPlugin) {
      confirmSharedPluginInstall();
    }
  }

  function cancelTrust() {
    setPendingTemplate(null);
    setPendingImport(null);
    setPendingPlugin(null);
    setTrustChecked(false);
  }

  return (
    <div className="view community-view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.community.eyebrow}
        title={t.community.title}
        subtitle={t.community.subtitle}
      />

      {featuredEntries.length > 0 ? (
        <section className="community-section" aria-labelledby="community-featured-title">
          <div className="section-heading">
            <div>
              <h2 id="community-featured-title">{t.community.featuredTitle}</h2>
              <p>{t.community.featuredSubtitle}</p>
            </div>
          </div>
          <div className="showcase-grid">
            {featuredEntries.map((entry) => (
              <article key={`featured-${entry.id}`} className="showcase-card featured-card">
                <span className="status-pill status-ok">
                  {entry.badge === "challenge"
                    ? t.community.challengeBadge
                    : t.community.featuredBadge}
                </span>
                <h3>{entry.pkg.name}</h3>
                <p>{entry.pkg.description}</p>
                <small className="community-author">{entry.pkg.author}</small>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void requestUseTemplate(entry.pkg, true)}
                >
                  <span>{t.community.useTemplate}</span>
                  <Icon name="arrow" size={18} className="icon-forward" />
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="community-section" aria-labelledby="community-gallery-title">
        <div className="section-heading">
          <div>
            <h2 id="community-gallery-title">{t.community.galleryTitle}</h2>
            <p>{t.community.gallerySubtitle}</p>
          </div>
        </div>
        <div className="starter-grid">
          {visibleCurated.map((pkg) => {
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
                {pkg.lineage ? (
                  <small className="community-lineage">
                    {interpolate(t.community.lineageCredit, {
                      credit: lineageCredit(pkg.lineage),
                    })}
                  </small>
                ) : null}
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
                <div className="community-card-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void requestUseTemplate(pkg, true)}
                    aria-label={interpolate(t.community.useTemplateLabel, { name: pkg.name })}
                  >
                    <span>{t.community.useTemplate}</span>
                    <Icon name="arrow" size={18} className="icon-forward" />
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setReportTarget({ id: pkg.id, name: pkg.name })}
                  >
                    {t.community.reportButton}
                  </button>
                </div>
              </article>
            );
          })}

          {visibleLocalTemplates.map((item) => {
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
                {item.package.lineage ? (
                  <small className="community-lineage">
                    {interpolate(t.community.lineageCredit, {
                      credit: lineageCredit(item.package.lineage),
                    })}
                  </small>
                ) : null}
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
                <div className="community-card-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void requestUseTemplate(item.package, false)}
                    aria-label={interpolate(t.community.useTemplateLabel, {
                      name: item.package.name,
                    })}
                  >
                    <span>{t.community.useTemplate}</span>
                    <Icon name="arrow" size={18} className="icon-forward" />
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      setReportTarget({ id: item.package.id, name: item.package.name })
                    }
                  >
                    {t.community.reportButton}
                  </button>
                </div>
              </article>
            );
          })}

          {visibleLocalPlugins.map((item) => (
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
              <div className="community-card-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void handleInstallSharedPlugin(item)}
                >
                  <span>{t.community.installPlugin}</span>
                  <Icon name="check" size={18} />
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setReportTarget({ id: item.plugin.id, name: item.plugin.name })}
                >
                  {t.community.reportButton}
                </button>
              </div>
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
              <div className="field">
                <label htmlFor="share-license">{t.community.licenseLabel}</label>
                <select
                  id="share-license"
                  value={license}
                  onChange={(event) => setLicense(event.target.value)}
                >
                  {LICENSE_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {communityText[option.labelKey] ?? option.id}
                    </option>
                  ))}
                </select>
                <small className="field-hint">
                  {communityText[
                    LICENSE_OPTIONS.find((option) => option.id === license)?.summaryKey ?? ""
                  ] ?? ""}
                </small>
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
              {sharePreview.lineage ? (
                <p className="field-hint">
                  {interpolate(t.community.lineageCredit, {
                    credit: lineageCredit(sharePreview.lineage),
                  })}{" "}
                  · {t.community.lineageShareNote}
                </p>
              ) : null}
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
                <button type="button" className="secondary-button" onClick={handleGitHubExport}>
                  <Icon name="export" size={17} />
                  <span>{t.community.exportGitHub}</span>
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!shareTrusted}
                  onClick={handleSharePublish}
                >
                  <Icon name="sparkles" size={17} />
                  <span>{t.community.publish}</span>
                </button>
              </div>
              <label className="toggle-row trust-unsigned-row">
                <input
                  type="checkbox"
                  checked={shareTrusted}
                  onChange={(event) => setShareTrusted(event.target.checked)}
                />
                <span>{t.community.publishTrustCheckbox}</span>
              </label>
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
            <button type="button" className="primary-button" onClick={() => void handleImport()}>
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

      <section
        className="panel community-panel community-reviews-panel"
        aria-labelledby="community-reviews-title"
      >
        <h2 id="community-reviews-title">{t.community.reviewSectionTitle}</h2>
        <p className="field-hint">{t.community.reviewSectionSubtitle}</p>
        <div className="community-columns">
          <div className="community-review-form">
            <div className="field">
              <label htmlFor="review-item">{t.community.reviewItemLabel}</label>
              <select
                id="review-item"
                value={activeReviewId}
                onChange={(event) => setReviewItemId(event.target.value)}
              >
                {visibleTemplatePackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="review-stars">{t.community.reviewStars}</label>
              <select
                id="review-stars"
                value={reviewStars}
                onChange={(event) => setReviewStars(Number(event.target.value))}
              >
                {[5, 4, 3, 2, 1].map((stars) => (
                  <option key={stars} value={stars}>
                    {"★".repeat(stars)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="review-author">{t.community.reviewAuthor}</label>
              <input
                id="review-author"
                value={reviewAuthor}
                onChange={(event) => setReviewAuthor(event.target.value)}
                maxLength={40}
              />
            </div>
            <div className="field">
              <label htmlFor="review-text">{t.community.reviewText}</label>
              <textarea
                id="review-text"
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                placeholder={t.community.reviewPlaceholder}
                rows={3}
                maxLength={280}
              />
            </div>
            {reviewError ? (
              <p className="editor-alert editor-alert-error" role="alert">
                {reviewError}
              </p>
            ) : null}
            <button type="button" className="primary-button" onClick={handleReviewSubmit}>
              {t.community.reviewSubmit}
            </button>
          </div>
          <div className="community-review-list">
            <h3>{t.community.reviewText}</h3>
            {activeReviews.length === 0 ? (
              <p className="side-empty">{t.community.reviewNoReviews}</p>
            ) : (
              <ul className="pack-list">
                {activeReviews.map((review) => (
                  <li key={review.id} className="pack-card">
                    <div>
                      <strong>
                        {"★".repeat(review.stars)} · {review.author}
                      </strong>
                      <p>{review.text}</p>
                      <small>{review.createdAt.slice(0, 10)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <section className="community-moderation-queue" aria-labelledby="moderation-queue-title">
          <div className="settings-label-row">
            <h3 id="moderation-queue-title">{t.community.reportQueueTitle}</h3>
            <span className="status-pill status-neutral">
              {pendingModeration.length} / {moderation.reports.length}
            </span>
          </div>
          {pendingModeration.length === 0 ? (
            <p className="side-empty">{t.community.reportQueueEmpty}</p>
          ) : (
            <ul className="pack-list">
              {pendingModeration.map((report) => (
                <li key={report.id} className="pack-card moderation-item">
                  <div>
                    <strong>{report.itemName}</strong>
                    <p>
                      {reasonText(report.reason)}
                      {report.detail ? ` — ${report.detail}` : ""}
                    </p>
                    <small>{report.createdAt.slice(0, 10)}</small>
                  </div>
                  <div className="pack-dialog-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleModerationAction(report.id, "dismiss")}
                    >
                      {t.community.moderationDismiss}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleModerationAction(report.id, "hide")}
                    >
                      {t.community.moderationHide}
                    </button>
                    <button
                      type="button"
                      className="danger-button"
                      onClick={() => handleModerationAction(report.id, "block")}
                    >
                      {t.community.moderationBlock}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {reportTarget ? (
          <section className="community-report-form" aria-labelledby="community-report-title">
            <h3 id="community-report-title">{t.community.reportTitle}</h3>
            <p className="field-hint">{reportTarget.name}</p>
            <div className="field">
              <label htmlFor="report-reason">{t.community.reportReason}</label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value as ReportReason)}
              >
                {(["spam", "unsafe", "stolen", "broken", "other"] as const).map((reason) => (
                  <option key={reason} value={reason}>
                    {reasonText(reason)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="report-detail">{t.community.reportDetail}</label>
              <input
                id="report-detail"
                value={reportDetail}
                onChange={(event) => setReportDetail(event.target.value)}
                maxLength={200}
              />
            </div>
            <div className="pack-dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setReportTarget(null)}
              >
                {t.community.trustCancel}
              </button>
              <button type="button" className="primary-button" onClick={handleReportSubmit}>
                {t.community.reportSubmit}
              </button>
            </div>
          </section>
        ) : null}
      </section>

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

      {trustOpen ? (
        <div className="dialog-backdrop">
          <div
            className="advanced-panel community-trust-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-trust-title"
          >
            <div className="advanced-panel-header">
              <div>
                <h2 id="community-trust-title">{t.community.trustTitle}</h2>
                <p className="panel-subtitle">
                  {trustKind === "template" && pendingTemplate
                    ? interpolate(t.community.trustTemplateBody, {
                        name: trustName,
                        author: pendingTemplate.pkg.author,
                        license: pendingTemplate.pkg.license,
                      })
                    : trustName}
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={cancelTrust}
                aria-label={t.community.trustClose}
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <div className="advanced-panel-body community-trust-body">
              <p className="backup-status backup-ok" role="status">
                {trustScan && trustScan.verdict !== "clean"
                  ? interpolate(t.community.scanFindings, { count: trustScan.findings.length })
                  : t.community.scanClean}
              </p>
              <p className="field-hint">{signatureText(trustStatus, trustKeyId)}</p>
              {trustLineage ? (
                <p className="field-hint">
                  {interpolate(t.community.lineageCredit, {
                    credit: lineageCredit(trustLineage),
                  })}
                </p>
              ) : null}
              <div>
                <h3>{t.community.permissionsTitle}</h3>
                <ul className="pack-list">
                  {trustPermissions.length === 0 ? (
                    <li className="permission-line">{t.community.permissionMessages}</li>
                  ) : (
                    trustPermissions.map((permission) => (
                      <li key={permission} className="permission-line">
                        <Icon name="check" size={15} />
                        <span>{permissionText(permission)}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
              {trustNeedsCheckbox ? (
                <label className="toggle-row trust-unsigned-row">
                  <input
                    type="checkbox"
                    checked={trustChecked}
                    onChange={(event) => setTrustChecked(event.target.checked)}
                  />
                  <span>{t.community.trustUnsignedCheckbox}</span>
                </label>
              ) : null}
              <div className="alert-actions">
                <button type="button" className="secondary-button" onClick={cancelTrust}>
                  {t.community.trustCancel}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!trustCanConfirm || trustStatus === "invalid"}
                  onClick={confirmTrust}
                >
                  {pendingTemplate
                    ? t.community.trustConfirmUse
                    : pendingImport
                      ? t.community.trustConfirmImport
                      : t.community.trustConfirmInstall}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
