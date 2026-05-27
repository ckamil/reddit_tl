const TARGET_HOST = "www.reddit.com";
const PATH_PREFIX = "/r/";
const TL_KEY = "tl";
const TL_VALUE = "pl";
const STORAGE_KEY = "enabled";

// Cache stanu (włączone/wyłączone). undefined => jeszcze nie wczytano ze storage.
let enabledCache;

async function isEnabled() {
  if (enabledCache === undefined) {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    enabledCache = stored[STORAGE_KEY] !== false; // domyślnie włączone
  }
  return enabledCache;
}

function updateButton(enabled) {
  browser.action.setBadgeText({ text: enabled ? "WŁ" : "WYŁ" });
  browser.action.setBadgeBackgroundColor({ color: enabled ? "#2e7d32" : "#777777" });
  browser.action.setTitle({
    title: enabled
      ? "Tłumaczenie Reddita: WŁĄCZONE\nKliknij, aby wyłączyć (usunąć ?tl=pl)"
      : "Tłumaczenie Reddita: WYŁĄCZONE\nKliknij, aby włączyć (dodać ?tl=pl)"
  });
}

// Przechwytuje nawigacje do www.reddit.com jeszcze przed załadowaniem strony
// i przekierowuje na ten sam adres z doklejonym ?tl=pl, gdy parametru brakuje
// i funkcja jest włączona. Listener jest asynchroniczny, dzięki czemu po
// wybudzeniu event page poprawnie czeka na stan ze storage (brak wyścigu).
browser.webRequest.onBeforeRequest.addListener(
  async (details) => {
    if (details.method !== "GET") return {};
    if (!(await isEnabled())) return {};

    let url;
    try {
      url = new URL(details.url);
    } catch (e) {
      return {};
    }

    if (url.hostname !== TARGET_HOST) return {};
    if (!url.pathname.startsWith(PATH_PREFIX)) return {};
    if (url.searchParams.has(TL_KEY)) return {};

    url.searchParams.set(TL_KEY, TL_VALUE);
    return { redirectUrl: url.toString() };
  },
  {
    urls: ["*://www.reddit.com/r/*"],
    types: ["main_frame"]
  },
  ["blocking"]
);

// Lewy klik w przycisk na pasku narzędzi przełącza tłumaczenie i od razu
// dostosowuje aktywną kartę (dodaje albo usuwa ?tl=pl i przeładowuje).
browser.action.onClicked.addListener(async () => {
  const enabled = !(await isEnabled());
  enabledCache = enabled;
  await browser.storage.local.set({ [STORAGE_KEY]: enabled });
  updateButton(enabled);
  await applyToActiveTab(enabled);
});

async function applyToActiveTab(enabled) {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || tab.id === undefined) return;

  let url;
  try {
    url = new URL(tab.url);
  } catch (e) {
    return;
  }
  if (url.hostname !== TARGET_HOST || !url.pathname.startsWith(PATH_PREFIX)) return;

  if (enabled) {
    if (url.searchParams.get(TL_KEY) === TL_VALUE) return;
    url.searchParams.set(TL_KEY, TL_VALUE);
  } else {
    if (!url.searchParams.has(TL_KEY)) return;
    url.searchParams.delete(TL_KEY);
  }
  await browser.tabs.update(tab.id, { url: url.toString() });
}

// Ustaw wygląd przycisku przy każdym starcie event page.
isEnabled().then(updateButton);
