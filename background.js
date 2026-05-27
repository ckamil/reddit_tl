const TARGET_HOST = "www.reddit.com";
const TL_KEY = "tl";
const TL_VALUE = "pl";

// Przechwytuje nawigacje do www.reddit.com jeszcze przed załadowaniem strony
// i przekierowuje na ten sam adres z doklejonym ?tl=pl, jeśli parametru brakuje.
// Dzięki temu Reddit od razu renderuje się po polsku (bez migotania i bez pętli
// przeładowań: po przekierowaniu parametr już istnieje, więc reguła nie zadziała).
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.method !== "GET") {
      return {};
    }

    let url;
    try {
      url = new URL(details.url);
    } catch (e) {
      return {};
    }

    if (url.hostname !== TARGET_HOST || url.searchParams.has(TL_KEY)) {
      return {};
    }

    url.searchParams.set(TL_KEY, TL_VALUE);
    return { redirectUrl: url.toString() };
  },
  {
    urls: ["*://www.reddit.com/*"],
    types: ["main_frame"]
  },
  ["blocking"]
);
