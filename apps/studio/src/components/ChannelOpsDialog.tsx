import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import {
  buildWelcomeFlow,
  channelStats,
  checkAntiSpam,
  createCaptcha,
  createQuizQuestion,
  createScheduledPost,
  dueScheduledPosts,
  emptyAntiSpamState,
  gradeQuiz,
  loadChannelOpsStore,
  publishDuePosts,
  saveChannelOpsStore,
  summarizePoll,
  verifyCaptcha,
  type AntiSpamAction,
  type AntiSpamState,
  type ChannelOpsStore,
  type QuizQuestion,
} from "../channels/pro";
import { interpolate, useI18n } from "../i18n";

interface ChannelOpsDialogProps {
  projectName: string;
  onClose: () => void;
}

export function ChannelOpsDialog({ projectName, onClose }: ChannelOpsDialogProps) {
  const { t, number } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [store, setStore] = useState<ChannelOpsStore>(() => loadChannelOpsStore());
  const [spamState, setSpamState] = useState<AntiSpamState>(() => emptyAntiSpamState());
  const [testUser, setTestUser] = useState("1001");
  const [testText, setTestText] = useState("");
  const [spamResult, setSpamResult] = useState<{ action: AntiSpamAction; reason: string } | null>(
    null,
  );
  const [captcha, setCaptcha] = useState(() => createCaptcha());
  const [answer, setAnswer] = useState("");
  const [captchaMessage, setCaptchaMessage] = useState<string | null>(null);
  const [flowSteps, setFlowSteps] = useState<string[]>([]);
  const [requireApprove, setRequireApprove] = useState(true);
  const [channel, setChannel] = useState("@my_channel");
  const [postText, setPostText] = useState("");
  const [when, setWhen] = useState(
    () => new Date(Date.now() + 3600_000).toISOString().slice(0, 19) + "Z",
  );
  const [postError, setPostError] = useState<string | null>(null);
  const [postMessage, setPostMessage] = useState<string | null>(null);
  const [question, setQuestion] = useState("Which block repeats a task?");
  const [options, setOptions] = useState("Loop, Button, Picture");
  const [correct, setCorrect] = useState("0");
  const [points, setPoints] = useState("10");
  const [quiz, setQuiz] = useState<QuizQuestion | null>(null);
  const [quizAnswer, setQuizAnswer] = useState("0");
  const [quizMessage, setQuizMessage] = useState<string | null>(null);
  const [pollVotes, setPollVotes] = useState("3,7,2");
  const [pollResult, setPollResult] = useState<ReturnType<typeof summarizePoll> | null>(null);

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

  function commit(next: ChannelOpsStore) {
    setStore(next);
    saveChannelOpsStore(next);
  }

  function updateConfig(patch: Partial<ChannelOpsStore["antiSpam"]>) {
    commit({ ...store, antiSpam: { ...store.antiSpam, ...patch } });
  }

  const stats = channelStats({
    members: store.memberCount,
    previousMembers: store.previousMembers,
    posts: [{ views: store.views, reactions: store.reactions }],
  });
  const due = dueScheduledPosts(store.posts);

  return (
    <div className="dialog-backdrop">
      <div
        className="advanced-panel channel-ops-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="channel-ops-title"
      >
        <div className="advanced-panel-header">
          <div>
            <h2 id="channel-ops-title">{t.channels.title}</h2>
            <p className="panel-subtitle">
              <bdi>{projectName}</bdi> · {t.channels.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            ref={closeRef}
            onClick={onClose}
            aria-label={t.channels.close}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="advanced-panel-body channel-ops-body">
          <section className="commerce-card" aria-labelledby="ch-antispam-title">
            <h3 id="ch-antispam-title">{t.channels.antispamTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="ch-window">{t.channels.windowLabel}</label>
                <input
                  id="ch-window"
                  type="number"
                  min={1}
                  value={store.antiSpam.floodWindowSeconds}
                  onChange={(event) =>
                    updateConfig({
                      floodWindowSeconds: Math.max(1, Number(event.target.value) || 10),
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="ch-max">{t.channels.maxLabel}</label>
                <input
                  id="ch-max"
                  type="number"
                  min={1}
                  value={store.antiSpam.maxMessages}
                  onChange={(event) =>
                    updateConfig({ maxMessages: Math.max(1, Number(event.target.value) || 5) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="ch-words">{t.channels.wordsLabel}</label>
                <input
                  id="ch-words"
                  value={store.antiSpam.blockedWords.join(", ")}
                  onChange={(event) =>
                    updateConfig({
                      blockedWords: event.target.value
                        .split(",")
                        .map((word) => word.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
            </div>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={store.antiSpam.blockLinks}
                onChange={(event) => updateConfig({ blockLinks: event.target.checked })}
              />
              <span>{t.channels.linksLabel}</span>
            </label>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={store.antiSpam.blockDuplicates}
                onChange={(event) => updateConfig({ blockDuplicates: event.target.checked })}
              />
              <span>{t.channels.dupesLabel}</span>
            </label>
            <h4>{t.channels.testTitle}</h4>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="ch-test-user">{t.channels.testUser}</label>
                <input
                  id="ch-test-user"
                  value={testUser}
                  onChange={(event) => setTestUser(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-test-text">{t.channels.testText}</label>
                <input
                  id="ch-test-text"
                  value={testText}
                  onChange={(event) => setTestText(event.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                const result = checkAntiSpam(
                  spamState,
                  { userId: testUser, text: testText },
                  store.antiSpam,
                );
                setSpamState(result.state);
                setSpamResult({ action: result.action, reason: result.reason });
              }}
            >
              {t.channels.runCheck}
            </button>
            {spamResult ? (
              <p className="backup-status backup-ok" role="status">
                {spamResult.action === "allow"
                  ? t.channels.actionAllow
                  : spamResult.action === "block"
                    ? t.channels.actionBlock
                    : spamResult.action === "mute"
                      ? t.channels.actionMute
                      : t.channels.actionWarn}
                {" · "}
                {interpolate(t.channels.reasonLabel, { reason: spamResult.reason })}
              </p>
            ) : null}
          </section>

          <section className="commerce-card" aria-labelledby="ch-captcha-title">
            <h3 id="ch-captcha-title">{t.channels.captchaTitle}</h3>
            <p>
              <strong>{t.channels.captchaQuestion}:</strong>{" "}
              <span data-testid="captcha-question">{captcha.question}</span>
            </p>
            <div className="backup-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setCaptcha(createCaptcha());
                  setAnswer("");
                  setCaptchaMessage(null);
                }}
              >
                {t.channels.newCaptcha}
              </button>
              <div className="field">
                <label htmlFor="ch-answer">{t.channels.answerLabel}</label>
                <input
                  id="ch-answer"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  const result = verifyCaptcha(captcha, answer);
                  setCaptcha(result.challenge);
                  setCaptchaMessage(
                    result.ok
                      ? t.channels.captchaOk
                      : result.error === "expired"
                        ? t.channels.captchaExpired
                        : result.error === "used"
                          ? t.channels.captchaUsed
                          : t.channels.captchaWrong,
                  );
                }}
              >
                {t.channels.verifyAnswer}
              </button>
            </div>
            {captchaMessage ? (
              <p className="backup-status backup-ok" role="status">
                {captchaMessage}
              </p>
            ) : null}
            <h4>{t.channels.flowTitle}</h4>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={requireApprove}
                onChange={(event) => setRequireApprove(event.target.checked)}
              />
              <span>{t.channels.flowRequireApprove}</span>
            </label>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setFlowSteps(
                  buildWelcomeFlow({
                    title: projectName,
                    requireCaptcha: true,
                    approveNewMembers: requireApprove,
                  }).steps.map((step) => step.title),
                )
              }
            >
              {t.channels.flowBuild}
            </button>
            {flowSteps.length > 0 ? (
              <ol className="pack-step-list">
                {flowSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : null}
          </section>

          <section className="commerce-card" aria-labelledby="ch-posts-title">
            <h3 id="ch-posts-title">{t.channels.postsTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="ch-channel">{t.channels.channelLabel}</label>
                <input
                  id="ch-channel"
                  dir="ltr"
                  value={channel}
                  onChange={(event) => setChannel(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-post-text">{t.channels.postText}</label>
                <input
                  id="ch-post-text"
                  value={postText}
                  onChange={(event) => setPostText(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-when">{t.channels.whenLabel}</label>
                <input
                  id="ch-when"
                  dir="ltr"
                  value={when}
                  onChange={(event) => setWhen(event.target.value)}
                />
              </div>
            </div>
            <div className="backup-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setPostError(null);
                  setPostMessage(null);
                  const created = createScheduledPost({ channel, text: postText, publishAt: when });
                  if (!created.ok) {
                    setPostError(
                      created.error === "invalid" ? t.channels.invalidPost : t.channels.invalidPost,
                    );
                    return;
                  }
                  commit({ ...store, posts: [created.post, ...store.posts] });
                  setPostText("");
                }}
              >
                {t.channels.addPost}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setPostError(null);
                  const result = publishDuePosts(store.posts, Date.now());
                  commit({ ...store, posts: result.remaining });
                  setPostMessage(
                    interpolate(t.channels.publishedCount, {
                      count: number(result.published.length),
                    }),
                  );
                }}
              >
                {t.channels.publishDue}
              </button>
            </div>
            {postError ? (
              <p className="backup-status backup-bad" role="alert">
                {postError}
              </p>
            ) : null}
            {postMessage ? (
              <p className="backup-status backup-ok" role="status">
                {postMessage}
              </p>
            ) : null}
            {store.posts.length === 0 ? (
              <p className="side-empty">{t.channels.postsEmpty}</p>
            ) : (
              <ul className="pack-list">
                {store.posts.slice(0, 4).map((post) => (
                  <li key={post.id} className="pack-card">
                    <div>
                      <strong>{post.channel}</strong>
                      <p>{post.text}</p>
                      <small>
                        {post.status} · {post.publishAt} ·{" "}
                        {due.some((item) => item.id === post.id) ? "due" : t.channels.upcomingLabel}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="commerce-card" aria-labelledby="ch-quiz-title">
            <h3 id="ch-quiz-title">{t.channels.quizTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="ch-question">{t.channels.questionLabel}</label>
                <input
                  id="ch-question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-options">{t.channels.optionsLabel}</label>
                <input
                  id="ch-options"
                  dir="ltr"
                  value={options}
                  onChange={(event) => setOptions(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-correct">{t.channels.correctLabel}</label>
                <input
                  id="ch-correct"
                  type="number"
                  min={0}
                  value={correct}
                  onChange={(event) => setCorrect(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ch-points">{t.channels.pointsLabel}</label>
                <input
                  id="ch-points"
                  type="number"
                  min={1}
                  value={points}
                  onChange={(event) => setPoints(event.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setQuizMessage(null);
                const created = createQuizQuestion({
                  question,
                  options: options.split(","),
                  correctIndex: Number(correct),
                  points: Number(points),
                });
                if (!created) {
                  setQuizMessage(t.channels.invalidQuiz);
                  setQuiz(null);
                  return;
                }
                setQuiz(created);
              }}
            >
              {t.channels.createQuiz}
            </button>
            {quiz ? (
              <div className="backup-actions">
                <div className="field">
                  <label htmlFor="ch-quiz-answer">{t.channels.answerLabel2}</label>
                  <input
                    id="ch-quiz-answer"
                    type="number"
                    min={0}
                    value={quizAnswer}
                    onChange={(event) => setQuizAnswer(event.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    const graded = gradeQuiz(quiz, Number(quizAnswer));
                    setQuizMessage(
                      graded.correct
                        ? interpolate(t.channels.quizCorrect, { points: number(graded.points) })
                        : t.channels.quizWrong,
                    );
                  }}
                >
                  {t.channels.gradeQuiz}
                </button>
              </div>
            ) : null}
            {quizMessage ? (
              <p className="backup-status backup-ok" role="status">
                {quizMessage}
              </p>
            ) : null}
            <div className="backup-actions">
              <div className="field">
                <label htmlFor="ch-poll-votes">{t.channels.pollVotes}</label>
                <input
                  id="ch-poll-votes"
                  dir="ltr"
                  value={pollVotes}
                  onChange={(event) => setPollVotes(event.target.value)}
                />
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setPollResult(
                    summarizePoll(
                      options
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean),
                      pollVotes.split(",").map((item) => Number(item.trim())),
                    ),
                  )
                }
              >
                {t.channels.pollSummary}
              </button>
            </div>
            {pollResult ? (
              <ul className="pack-step-list">
                {pollResult.results.map((item) => (
                  <li key={item.option}>
                    {item.option}:{" "}
                    {interpolate(t.channels.votesLabel, {
                      count: number(item.votes),
                      percent: number(item.percent),
                    })}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="commerce-card" aria-labelledby="ch-stats-title">
            <h3 id="ch-stats-title">{t.channels.statsTitle}</h3>
            <div className="backup-grid">
              <div className="field">
                <label htmlFor="ch-members">{t.channels.membersLabel}</label>
                <input
                  id="ch-members"
                  type="number"
                  min={0}
                  value={store.memberCount}
                  onChange={(event) =>
                    commit({ ...store, memberCount: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="ch-prev">{t.channels.previousLabel}</label>
                <input
                  id="ch-prev"
                  type="number"
                  min={0}
                  value={store.previousMembers}
                  onChange={(event) =>
                    commit({
                      ...store,
                      previousMembers: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="ch-views">{t.channels.viewsLabel}</label>
                <input
                  id="ch-views"
                  type="number"
                  min={0}
                  value={store.views}
                  onChange={(event) =>
                    commit({ ...store, views: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="ch-reactions">{t.channels.reactionsLabel}</label>
                <input
                  id="ch-reactions"
                  type="number"
                  min={0}
                  value={store.reactions}
                  onChange={(event) =>
                    commit({ ...store, reactions: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
              </div>
            </div>
            <p className="field-hint" data-testid="channel-stats">
              {interpolate(t.channels.statsSummary, {
                growth: number(stats.growth),
                percent: number(stats.growthPercent),
                views: number(stats.averageViews),
                engagement: number(stats.engagementPercent),
              })}
            </p>
          </section>
        </div>
        <div className="advanced-panel-footer">
          <button type="button" className="secondary-button" onClick={onClose}>
            {t.channels.close}
          </button>
        </div>
      </div>
    </div>
  );
}
