import { describe, expect, it } from "vitest";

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
  publishDuePosts,
  summarizePoll,
  verifyCaptcha,
} from "./pro";

describe("stage 34 channel & group operations", () => {
  it("blocks words/links/duplicates and mutes flood bursts", () => {
    const config = {
      floodWindowSeconds: 10,
      maxMessages: 2,
      blockedWords: ["scam"],
      blockLinks: true,
      blockDuplicates: true,
    };
    let state = emptyAntiSpamState();
    const allowed = checkAntiSpam(state, { userId: "1", text: "Hello", now: 1000 }, config);
    expect(allowed.action).toBe("allow");
    state = allowed.state;
    expect(checkAntiSpam(state, { userId: "1", text: "Buy scam", now: 1100 }, config).action).toBe(
      "block",
    );
    expect(
      checkAntiSpam(state, { userId: "1", text: "Visit https://x.test", now: 1200 }, config).action,
    ).toBe("block");
    expect(checkAntiSpam(state, { userId: "1", text: "Hello", now: 1300 }, config).action).toBe(
      "block",
    );
    const second = checkAntiSpam(state, { userId: "1", text: "Second", now: 1400 }, config);
    expect(second.action).toBe("allow");
    state = second.state;
    expect(checkAntiSpam(state, { userId: "1", text: "Third", now: 1500 }, config)).toMatchObject({
      action: "mute",
      reason: "flood",
    });
    expect(
      checkAntiSpam(state, { userId: "1", text: "After window", now: 20_000 }, config).action,
    ).toBe("allow");
  });

  it("creates and verifies expiring captcha challenges and welcome flows", () => {
    const captcha = createCaptcha(1000, 5000);
    expect(captcha.question).toContain("+");
    expect(verifyCaptcha(captcha, "999", 2000)).toMatchObject({ ok: false, error: "wrong" });
    expect(verifyCaptcha(captcha, String(captcha.answer), 9000)).toMatchObject({
      ok: false,
      error: "expired",
    });
    const passed = verifyCaptcha(captcha, String(captcha.answer), 2000);
    expect(passed.ok).toBe(true);
    expect(verifyCaptcha(passed.challenge, String(captcha.answer), 2000)).toMatchObject({
      ok: false,
      error: "used",
    });
    expect(
      buildWelcomeFlow({ title: "Club", requireCaptcha: true, approveNewMembers: true }).steps.map(
        (step) => step.id,
      ),
    ).toEqual(["captcha", "rules", "approve"]);
    expect(
      buildWelcomeFlow({
        title: "Club",
        requireCaptcha: false,
        approveNewMembers: false,
      }).steps.map((step) => step.id),
    ).toEqual(["rules"]);
  });

  it("validates, grades and summarizes quizzes and polls", () => {
    expect(createQuizQuestion({ question: "Q?", options: ["A"], correctIndex: 0 })).toBeNull();
    const quiz = createQuizQuestion({
      question: "Best block?",
      options: ["Loop", "Picture"],
      correctIndex: 0,
      points: 10,
      id: "q1",
    });
    expect(quiz).not.toBeNull();
    expect(gradeQuiz(quiz!, 0)).toEqual({ correct: true, points: 10 });
    expect(gradeQuiz(quiz!, 1)).toEqual({ correct: false, points: 0 });
    const poll = summarizePoll(["Yes", "No", "Maybe"], [6, 3, 1]);
    expect(poll.total).toBe(10);
    expect(poll.results[0]).toEqual({ option: "Yes", votes: 6, percent: 60 });
    expect(summarizePoll(["Yes"], [0]).results[0]?.percent).toBe(0);
  });

  it("schedules posts, publishes due ones and computes channel statistics", () => {
    expect(createScheduledPost({ channel: "@c", text: "Hi", publishAt: "not-date" })).toEqual({
      ok: false,
      error: "invalid",
    });
    const earlier = createScheduledPost({
      channel: "@c",
      text: "First",
      publishAt: "2026-12-22T10:00:00Z",
      id: "p1",
    });
    const later = createScheduledPost({
      channel: "@c",
      text: "Second",
      publishAt: "2026-12-22T12:00:00Z",
      id: "p2",
    });
    expect(earlier.ok && later.ok).toBe(true);
    if (!earlier.ok || !later.ok) return;
    const posts = [later.post, earlier.post];
    expect(
      dueScheduledPosts(posts, Date.parse("2026-12-22T11:00:00Z")).map((post) => post.id),
    ).toEqual(["p1"]);
    const published = publishDuePosts(posts, Date.parse("2026-12-22T11:00:00Z"));
    expect(published.published.map((post) => post.id)).toEqual(["p1"]);
    expect(published.remaining.find((post) => post.id === "p1")?.status).toBe("published");
    expect(published.remaining.find((post) => post.id === "p2")?.status).toBe("scheduled");
    expect(
      channelStats({
        members: 150,
        previousMembers: 100,
        posts: [
          { views: 1000, reactions: 50 },
          { views: 500, reactions: 10 },
        ],
      }),
    ).toEqual({
      growth: 50,
      growthPercent: 50,
      postCount: 2,
      averageViews: 750,
      averageReactions: 30,
      engagementPercent: 4,
    });
  });
});
