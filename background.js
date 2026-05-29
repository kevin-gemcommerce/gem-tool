const SHOP_ID_HEADER = "x-gemx-shop-id";
const AUTHORIZATION_HEADER = "authorization";
const HEADER_CONTEXT_PREFIX = "headerContextByTab:";

const tabShopContext = new Map();
const latestHeadersByTab = new Map();

chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (!details.requestHeaders) return;
    // Headers must be attributable to a tab. A request with no tab (tabId < 0)
    // would otherwise leak across tabs and surface the wrong shop in the popup.
    if (details.tabId < 0) return;

    const headers = getHeaders(details.requestHeaders);

    if (!headers.shopId && !headers.authorizationToken) {
      return;
    }

    const headerContext = {
      ...headers,
      tabId: details.tabId,
      frameId: details.frameId,
      parentFrameId: details.parentFrameId,
      initiator: details.initiator || "",
      requestUrl: details.url,
      method: details.method,
      type: details.type,
      updatedAt: Date.now(),
    };

    latestHeadersByTab.set(details.tabId, headerContext);
    chrome.storage.session.set({
      [getHeaderContextKey(details.tabId)]: headerContext,
    });
  },
  { urls: ["https://api-dev.gemcommerce.xyz/*", "https://api.gemcommerce.xyz/*"] },
  ["requestHeaders", "extraHeaders"],
);

chrome.tabs.onRemoved.addListener((tabId) => {
  tabShopContext.delete(tabId);
  latestHeadersByTab.delete(tabId);
  chrome.storage.session.remove(getHeaderContextKey(tabId));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "getShopContextFromHeaders") return false;

  resolveShopContextFromHeaders(message)
    .then(sendResponse)
    .catch(() => sendResponse({}));

  return true;
});

async function resolveShopContextFromHeaders(message) {
  const cachedContext = tabShopContext.get(message.tabId);
  const latestHeaders = await getLatestHeaders(message.tabId);
  const domain = normalizeDomain(message.domain || "");
  const hasNewHeaders = latestHeaders && (!cachedContext || latestHeaders.updatedAt > cachedContext.updatedAt);

  if ((!cachedContext || cachedContext.domain !== domain) && hasNewHeaders && latestHeaders.shopId) {
    const nextContext = {
      ...latestHeaders,
      domain,
    };

    tabShopContext.set(message.tabId, nextContext);
    return nextContext;
  }

  if (cachedContext?.domain !== domain) {
    return {};
  }

  return {
    ...cachedContext,
    authorizationToken: latestHeaders?.authorizationToken || cachedContext?.authorizationToken || "",
  };
}

async function getLatestHeaders(tabId) {
  const tabHeaders = latestHeadersByTab.get(tabId);
  if (tabHeaders) return tabHeaders;

  const stored = await chrome.storage.session.get(getHeaderContextKey(tabId));
  const storedTabHeaders = stored[getHeaderContextKey(tabId)];
  if (storedTabHeaders) {
    latestHeadersByTab.set(tabId, storedTabHeaders);
    return storedTabHeaders;
  }

  return null;
}

function getHeaderContextKey(tabId) {
  return `${HEADER_CONTEXT_PREFIX}${tabId}`;
}

function normalizeDomain(domain) {
  return domain.trim().toLowerCase();
}

function getHeaders(requestHeaders) {
  const headers = {
    shopId: "",
    authorizationToken: "",
  };

  requestHeaders.forEach((header) => {
    const name = header.name.toLowerCase();

    if (name === SHOP_ID_HEADER) {
      headers.shopId = header.value || "";
    }

    if (name === AUTHORIZATION_HEADER) {
      headers.authorizationToken = header.value || "";
    }
  });

  return headers;
}
