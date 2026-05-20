const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refresh");
const commandInputEl = document.getElementById("commandInput");
const commandListEl = document.getElementById("commandList");
const showCommandsBtn = document.getElementById("showCommands");

const commands = [
  {
    name: "shop_id",
    description: "Copy current shop ID",
    getValue: (context) => context.shopId,
  },
  {
    name: "shop_domain",
    description: "Copy current shop domain",
    getValue: (context) => context.domain,
  },
  {
    name: "authorization_token",
    description: "Copy current Authorization header",
    getValue: (context) => context.authorizationToken,
  },
];

let currentContext = {
  shopId: "",
  domain: "",
  authorizationToken: "",
};

let filteredCommands = [...commands];
let selectedCommandIndex = 0;
let showAllCommands = false;
let copiedCommandName = "";
let copiedCommandTimer = null;

refreshBtn.addEventListener("click", loadContext);
commandInputEl.addEventListener("input", updateCommandList);
commandInputEl.addEventListener("keydown", handleCommandKeydown);
showCommandsBtn?.addEventListener("click", toggleCommandList);

document.addEventListener("DOMContentLoaded", () => {
  updateCommandList();
  loadContext();
  commandInputEl.focus();
});

async function loadContext() {
  setStatus("Reading current tab...");
  setContext({ shopId: "", domain: "", authorizationToken: "" });

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error("No active tab found");
    }

    const frameResults = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: collectPageContext,
    });

    const candidates = frameResults.map((result) => result.result).filter(Boolean);
    const detected = mergeCandidates(candidates);
    const domain = normalizeShopDomain(detected.domain || "");
    const fromHeaders = await fetchHeaderContext(tab.id, domain);
    const context = {
      shopId: fromHeaders.shopId || detected.shopId || "",
      domain,
      authorizationToken: fromHeaders.authorizationToken || "",
    };

    setContext(context);
    setStatus(context.domain || context.shopId ? "Ready to copy." : "Open your Shopify admin/app tab first.");
  } catch (error) {
    setStatus(error.message || "Could not read this tab.");
    setContext({ shopId: "", domain: "", authorizationToken: "" });
  }
}

function collectPageContext() {
  const url = window.location.href;
  const search = window.location.search;
  const bodyText = document.body?.innerText || "";
  const html = document.documentElement?.innerHTML || "";
  const metaShop = document.querySelector("meta[name='shopify-shop-domain']")?.content || "";
  const dataShop = document.querySelector("[data-shop-domain]")?.getAttribute("data-shop-domain") || "";
  const dataShopId = document.querySelector("[data-shop-id]")?.getAttribute("data-shop-id") || "";

  return {
    url,
    search,
    title: document.title || "",
    domain: metaShop || dataShop || extractDomain(`${url}\n${search}\n${bodyText}`),
    shopId: dataShopId || extractShopId(`${url}\n${search}\n${html}`),
  };

  function extractDomain(input) {
    const shopParam = new URLSearchParams(window.location.search).get("shop");
    if (shopParam) return shopParam;

    const adminStoreMatch = input.match(/admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]*)/i);
    if (adminStoreMatch) return `${adminStoreMatch[1]}.myshopify.com`;

    const myshopifyMatch = input.match(/([a-z0-9][a-z0-9-]*\.myshopify\.com)/i);
    return myshopifyMatch?.[1] || "";
  }

  function extractShopId(input) {
    const gidMatch = input.match(/gid:\/\/shopify\/Shop\/(\d+)/i);
    if (gidMatch) return gidMatch[1];

    const keyValueMatch = input.match(/["']?(?:shopId|shop_id|shopifyShopId)["']?\s*[:=]\s*["']?(\d{3,})/i);
    return keyValueMatch?.[1] || "";
  }
}

function mergeCandidates(candidates) {
  const appFrame = candidates.find((candidate) => candidate.domain && !candidate.url.includes("admin.shopify.com"));
  const anyWithId = candidates.find((candidate) => candidate.shopId);
  const anyWithDomain = candidates.find((candidate) => candidate.domain);

  return {
    shopId: anyWithId?.shopId || "",
    domain: normalizeShopDomain(appFrame?.domain || anyWithDomain?.domain || ""),
  };
}

async function fetchHeaderContext(tabId, domain) {
  return chrome.runtime.sendMessage({
    type: "getShopContextFromHeaders",
    tabId,
    domain,
  });
}

function setContext(context) {
  currentContext = context;
  updateCommandList();
}

async function copyValue(value) {
  if (!value) return;
  await navigator.clipboard.writeText(value);
  setStatus("Copied.");
}

function normalizeShopDomain(domain) {
  return domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
}

function setStatus(message) {
  statusEl.textContent = message;
}

function updateCommandList() {
  const query = normalizeCommandQuery(commandInputEl.value);
  filteredCommands = getVisibleCommands(query);
  selectedCommandIndex = Math.min(selectedCommandIndex, Math.max(filteredCommands.length - 1, 0));

  commandListEl.replaceChildren();
  if (showCommandsBtn) {
    showCommandsBtn.textContent = showAllCommands ? "Hide Commands" : "All Commands";
  }

  if (!filteredCommands.length) {
    const emptyEl = document.createElement("div");
    emptyEl.className = "empty-state";
    emptyEl.textContent = "No command found.";
    commandListEl.append(emptyEl);
    return;
  }

  filteredCommands.forEach((command, index) => {
    const itemEl = document.createElement("button");
    const value = command.getValue(currentContext);
    itemEl.type = "button";
    itemEl.className = [
      "command-item",
      index === selectedCommandIndex ? "is-selected" : "",
      command.name === copiedCommandName ? "is-copied" : "",
    ].filter(Boolean).join(" ");
    itemEl.disabled = !value;
    itemEl.setAttribute("role", "option");
    itemEl.setAttribute("aria-selected", String(index === selectedCommandIndex));
    itemEl.addEventListener("mousedown", (event) => event.preventDefault());
    itemEl.addEventListener("mouseenter", () => selectCommand(index));
    itemEl.addEventListener("click", () => runCommand(index));

    const nameEl = document.createElement("span");
    nameEl.className = "command-name";
    nameEl.textContent = `/${command.name}`;

    const descriptionEl = document.createElement("span");
    descriptionEl.className = "command-description";
    descriptionEl.textContent = command.name === copiedCommandName
      ? "Copied"
      : value
        ? command.description
        : "Value not found yet";

    itemEl.append(nameEl, descriptionEl);
    commandListEl.append(itemEl);
  });
}

function handleCommandKeydown(event) {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    moveSelection(1);
    return;
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    moveSelection(-1);
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    runCommand(selectedCommandIndex);
    return;
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    toggleCommandList();
  }
}

function moveSelection(direction) {
  if (!filteredCommands.length) return;
  selectedCommandIndex = (selectedCommandIndex + direction + filteredCommands.length) % filteredCommands.length;
  updateCommandList();
}

function toggleCommandList() {
  const shouldShowAllCommands = !showAllCommands;
  showAllCommands = shouldShowAllCommands;
  if (shouldShowAllCommands) {
    commandInputEl.value = "";
  }
  selectedCommandIndex = 0;
  updateCommandList();
  commandInputEl.focus();
}

function selectCommand(index) {
  selectedCommandIndex = index;
  syncSelectedCommand();
}

async function runCommand(index) {
  const command = filteredCommands[index];
  if (!command) return;

  const value = command.getValue(currentContext);
  if (!value) {
    setStatus(`${command.name} is not available.`);
    return;
  }

  await copyValue(value);
  showCopiedState(command.name);
  commandInputEl.focus();
}

function normalizeCommandQuery(value) {
  return value.trim().replace(/^\//, "").toLowerCase();
}

function getVisibleCommands(query) {
  if (query) {
    return commands.filter((command) => command.name.includes(query));
  }

  if (showAllCommands) {
    return [...commands];
  }

  return commands.slice(0, 2);
}

function showCopiedState(commandName) {
  copiedCommandName = commandName;
  updateCommandList();

  if (copiedCommandTimer) {
    clearTimeout(copiedCommandTimer);
  }

  copiedCommandTimer = setTimeout(() => {
    copiedCommandName = "";
    updateCommandList();
  }, 1200);
}

function syncSelectedCommand() {
  commandListEl.querySelectorAll(".command-item").forEach((itemEl, index) => {
    const isSelected = index === selectedCommandIndex;
    itemEl.classList.toggle("is-selected", isSelected);
    itemEl.setAttribute("aria-selected", String(isSelected));
  });
}
