import { supabase } from "../config/supabase.js";

const CACHED_AUTH_USER_KEY = "gm_cached_auth_user_v1";
const OFFLINE_LOCAL_USER_KEY = "gm_offline_local_user_v1";

function readStoredUser(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.id === "string" && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

export function clearOfflineWorkspaceSession() {
  localStorage.removeItem(CACHED_AUTH_USER_KEY);
  localStorage.removeItem(OFFLINE_LOCAL_USER_KEY);
}

const isBrowserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
let liveUser = null;
try {
  const { data, error } = await supabase.auth.getSession();
  liveUser = error ? null : data?.session?.user || null;
} catch {
  liveUser = null;
}

if (liveUser?.id) {
  localStorage.setItem(
    CACHED_AUTH_USER_KEY,
    JSON.stringify({ id: liveUser.id, email: liveUser.email || "" })
  );
  localStorage.removeItem(OFFLINE_LOCAL_USER_KEY);
}

const offlineFallbackUser = !liveUser
  ? ((isBrowserOffline && readStoredUser(CACHED_AUTH_USER_KEY)) || readStoredUser(OFFLINE_LOCAL_USER_KEY))
  : null;

export const workspaceUser = liveUser || offlineFallbackUser || null;
let activeUserId = workspaceUser?.id || null;

export function requireWorkspaceUserId() {
  if (!workspaceUser || activeUserId !== workspaceUser.id) {
    throw new Error("Your account changed. Sign in again before accessing study data.");
  }
  return workspaceUser.id;
}

export function workspaceKey(key) {
  return `${key}:user:${requireWorkspaceUserId()}`;
}

// Only the original owner may adopt the former single-user local data.
if (workspaceUser?.email?.toLowerCase() === "bethuelsteven159@gmail.com") {
  const marker = workspaceKey("gm_workspace_migrated_v1");
  if (!localStorage.getItem(marker)) {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("gm_") || key.includes(":user:")) continue;
      const target = workspaceKey(key);
      if (localStorage.getItem(target) === null) {
        localStorage.setItem(target, localStorage.getItem(key));
      }
    }
    localStorage.setItem(marker, "true");
  }
}

export const workspaceStorage = {
  getItem: key => localStorage.getItem(workspaceKey(key)),
  setItem: (key, value) => localStorage.setItem(workspaceKey(key), value),
  removeItem: key => localStorage.removeItem(workspaceKey(key))
};

supabase.auth.onAuthStateChange((_event, session) => {
  const nextUserId = session?.user?.id || null;
  if (nextUserId) {
    localStorage.setItem(
      CACHED_AUTH_USER_KEY,
      JSON.stringify({ id: session.user.id, email: session.user.email || "" })
    );
  } else {
    const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
    if ((offlineNow && readStoredUser(CACHED_AUTH_USER_KEY)) || readStoredUser(OFFLINE_LOCAL_USER_KEY)) {
      return;
    }
  }
  activeUserId = nextUserId;
  if (activeUserId !== (workspaceUser?.id || null)) {
    window.location.replace("./login.html");
  }
});
