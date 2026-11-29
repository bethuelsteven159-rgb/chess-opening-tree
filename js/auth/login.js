import { supabase } from "../config/supabase.js";

const googleLoginBtn = document.getElementById("googleLoginBtn");
const loginStatusEl = document.getElementById("loginStatus");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const THEME_KEY = "gm_opening_tree_theme_v1";

function updateThemeButton() {
  const isLight = document.documentElement.dataset.theme === "light";
  if (themeToggleBtn) themeToggleBtn.textContent = isLight ? "Dark mode" : "Light mode";
}

themeToggleBtn?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  updateThemeButton();
});

updateThemeButton();

function setStatus(message) {
  if (loginStatusEl) loginStatusEl.textContent = message;
}

function getRedirectUrl() {
  const currentUrl = window.location.href.split("?")[0].split("#")[0];
  if (currentUrl.endsWith("/login.html")) {
    return currentUrl.replace("/login.html", "/index.html");
  }
  return `${window.location.origin}/chess-opening-tree/index.html`;
}

const offlineStudioBtn = document.getElementById("offlineStudioBtn");
const CACHED_AUTH_USER_KEY = "gm_cached_auth_user_v1";
const OFFLINE_LOCAL_USER_KEY = "gm_offline_local_user_v1";

async function redirectIfAlreadySignedIn() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data?.session?.user) {
      window.location.href = "./index.html";
      return;
    }
  } catch {
    // Ignore network errors while offline.
  }

  if (navigator.onLine === false && localStorage.getItem(CACHED_AUTH_USER_KEY)) {
    window.location.href = "./index.html";
  }
}

offlineStudioBtn?.addEventListener("click", () => {
  const cached = localStorage.getItem(CACHED_AUTH_USER_KEY);
  if (!cached) {
    localStorage.setItem(
      OFFLINE_LOCAL_USER_KEY,
      JSON.stringify({
        id: "00000000-0000-4000-8000-000000000001",
        email: "Offline PC Studio",
        offlineOnly: true
      })
    );
  }
  window.location.href = "./index.html";
});

googleLoginBtn?.addEventListener("click", async () => {
  if (navigator.onLine === false) {
    setStatus("You're offline — tap 'Open Offline Studio' above to study & run Stockfish with zero data.");
    return;
  }
  const redirectUrl = getRedirectUrl();
  googleLoginBtn.disabled = true;
  setStatus("Opening Google sign-in...");

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUrl
    }
  });

  if (error) {
    googleLoginBtn.disabled = false;
    setStatus("Sign-in could not start.");
    alert(`Login failed: ${error.message}`);
  }
});

redirectIfAlreadySignedIn();
