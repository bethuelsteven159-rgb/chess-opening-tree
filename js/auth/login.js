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

async function redirectIfAlreadySignedIn() {
  const { data, error } = await supabase.auth.getSession();
  if (!error && data.session?.user) {
    window.location.href = "./index.html";
  }
}

googleLoginBtn?.addEventListener("click", async () => {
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
