export interface OfflineCapability {
  id: "editing" | "simulating" | "exporting" | "learning" | "templates" | "updates" | "community";
  offline: boolean;
  message: { en: string; fa: string };
}

export const OFFLINE_CAPABILITIES: readonly OfflineCapability[] = [
  {
    id: "editing",
    offline: true,
    message: {
      en: "Editing blocks works fully offline.",
      fa: "ویرایش بلوک‌ها کامل آفلاین کار می‌کند.",
    },
  },
  {
    id: "simulating",
    offline: true,
    message: { en: "The simulator works fully offline.", fa: "شبیه‌ساز کامل آفلاین کار می‌کند." },
  },
  {
    id: "exporting",
    offline: true,
    message: { en: "Exporting works fully offline.", fa: "خروجی گرفتن کامل آفلاین کار می‌کند." },
  },
  {
    id: "learning",
    offline: true,
    message: {
      en: "Lessons and quests work offline.",
      fa: "درس‌ها و مأموریت‌ها آفلاین کار می‌کنند.",
    },
  },
  {
    id: "templates",
    offline: true,
    message: { en: "Built-in templates work offline.", fa: "قالب‌های داخلی آفلاین کار می‌کنند." },
  },
  {
    id: "updates",
    offline: false,
    message: {
      en: "Updates wait until the internet is back.",
      fa: "به‌روزرسانی تا برگشت اینترنت صبر می‌کند.",
    },
  },
  {
    id: "community",
    offline: false,
    message: {
      en: "Shared community items wait for the internet.",
      fa: "موارد اشتراکی جامعه منتظر اینترنت می‌مانند.",
    },
  },
];

export function offlineCapability(id: OfflineCapability["id"]): OfflineCapability {
  return OFFLINE_CAPABILITIES.find((item) => item.id === id)!;
}

export function offlineStatus(): { online: boolean; label: { en: string; fa: string } } {
  const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
  return {
    online,
    label: online
      ? { en: "Online", fa: "آنلاین" }
      : {
          en: "Offline — everything still works except updates and community.",
          fa: "آفلاین — همه‌چیز به‌جز به‌روزرسانی و جامعه کار می‌کند.",
        },
  };
}

export async function degradeOffline<T>(
  action: () => Promise<T>,
  fallback: T,
): Promise<{ value: T; degraded: boolean }> {
  try {
    return { value: await action(), degraded: false };
  } catch {
    return { value: fallback, degraded: true };
  }
}

export function offlineReport(): { online: boolean; offlineIds: string[]; waitingIds: string[] } {
  return {
    online: offlineStatus().online,
    offlineIds: OFFLINE_CAPABILITIES.filter((item) => item.offline).map((item) => item.id),
    waitingIds: OFFLINE_CAPABILITIES.filter((item) => !item.offline).map((item) => item.id),
  };
}
