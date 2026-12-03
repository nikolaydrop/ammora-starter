import { giwaSepoliaAutoRouteDeployment } from "@ammora-protocol/sdk";
import {
  createPublicClient, createWalletClient, custom, defineChain,
  erc20Abi, fallback, formatUnits, getAddress, http, isAddress,
  parseEther, parseUnits, formatEther
} from "viem";

const TOKEN_LIST = [
  { symbol: "ETH", name: "Ether (native)", address: null, decimals: 18, icon: "⟠" },
  { 
    symbol: "tAMM", 
    name: "tAmm Coin", 
    address: "0x10b3cc2fc981277ada576891cf649d0aba768b06", 
    decimals: 6, 
    icon: "🪙",
    pool: "0x1EF92A6a9BB4bBed2b385Dd5E688F88e7965BCf8",
    router: "0x4FC91b90087288520A7bB4aA7Ab5441bb4E9C496",
    quoteToken: "0x4200000000000000000000000000000000000006"
  },
];

const norm = (a) => (a ? getAddress(a.toLowerCase()) : null);
const TOKENS = TOKEN_LIST.map(t => ({
  ...t,
  native: !t.address,
  address: norm(t.address),
  pool: norm(t.pool),
  router: norm(t.router),
  quoteToken: norm(t.quoteToken)
}));

const POOL_ABI = [{
  type: "function",
  name: "quoteExactIn",
  stateMutability: "view",
  inputs: [
    { name: "tokenIn", type: "address" },
    { name: "amountIn", type: "uint256" }
  ],
  outputs: [{ name: "amountOut", type: "uint256" }]
}];

const CHAIN_ID = 91342;
const RPC_URL = "https://sepolia-rpc.giwa.io";
const FALLBACK_RPC = "https://sepolia-rpc-flashblocks.giwa.io";
const RPC_URLS = [RPC_URL, FALLBACK_RPC];

const chain = defineChain({
  id: CHAIN_ID,
  name: "GIWA Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: RPC_URLS } },
  blockExplorers: { default: { name: "Explorer", url: "https://sepolia-explorer.giwa.io" } }
});

const pub = createPublicClient({
  chain,
  transport: fallback(RPC_URLS.map(u => http(u, { timeout: 8000, retryCount: 0 })), { retryCount: 0 })
});

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

let account = null;
let wallet = null;

const short = a => `${a.slice(0, 6)}...${a.slice(-4)}`;
const fmt = v => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumSignificantDigits: 7 }) : String(v);
};

function msg(text, cls = "") {
  const m = $("msg");
  if (!m) return;
  m.className = `status ${cls}`;
  m.textContent = text;
}

const SIDES = ["From", "To"];
const st = { From: { index: 0 }, To: { index: 1 } };
const customMeta = { From: null, To: null };

const ui = s => ({
  root: $("pick" + s),
  box: $("custom" + s),
  addr: $("addr" + s),
  info: $("info" + s)
});

function tokenOf(s) {
  const i = st[s].index;
  if (i >= 0) return TOKENS[i];
  const m = customMeta[s];
  const a = ui(s).addr?.value?.trim();
  return m && isAddress(a) ? {
    custom: true,
    native: false,
    address: norm(a),
    symbol: m.symbol,
    name: m.name,
    decimals: m.decimals
  } : null;
}

function renderPicker(s) {
  const { root, box } = ui(s);
  if (!root) return;
  const i = st[s].index;
  const t = i >= 0 ? TOKENS[i] : null;
  const btn = root.querySelector(".pickbtn");
  if (btn) {
    btn.replaceChildren(
      el("span", "ti", t ? t.icon : "➕"),
      el("span", "ts", t ? t.symbol : (customMeta[s]?.symbol || "Custom")),
      el("span", "chev", "▾")
    );
  }
  if (box) box.classList.toggle("show", i < 0);
}

function buildPicker(s) {
  const root = ui(s).root;
  if (!root) return;

  const btn = el("button", "pickbtn");
  btn.type = "button";
  const menu = el("ul", "menu");
  menu.hidden = true;

  const add = (i, icon, symbol, name) => {
    const li = el("li", "opt");
    const tm = el("span", "tm");
    tm.append(el("b", null, symbol), el("small", null, name));
    li.append(el("span", "ti", icon), tm);
    li.onclick = () => {
      st[s].index = i;
      renderPicker(s);
      menu.hidden = true;
      schedule();
    };
    menu.append(li);
  };

  TOKENS.forEach((t, i) => add(i, t.icon, t.symbol, t.name));
  add(-1, "➕", "Custom token", "Paste address");

  btn.onclick = (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
  };

  root.replaceChildren(btn, menu);
  renderPicker(s);
}

document.addEventListener("click", e => {
  if (!e.target.closest(".picker")) {
    document.querySelectorAll(".menu").forEach(m => m.hidden = true);
  }
});

function pairOf() {
  const a = tokenOf("From");
  const b = tokenOf("To");
  if (!a || !b) return { error: "Select both tokens" };
  if (a.native === b.native && (a.native || a.address === b.address)) {
    return { error: "Choose different tokens" };
  }
  const token = a.native ? b : b.native ? a : null;
  if (!token) return { error: "Only ETH pairs supported right now" };
  if (!token.pool) return { error: `No pool for ${token.symbol}` };
  return { buying: a.native, token, pool: token.pool, from: a, to: b };
}

async function runQuote() {
  const amtEl = $("amt");
  const outEl = $("amountTo");
  if (!amtEl || !outEl) return;

  const amtStr = amtEl.value.trim().replace(",", ".");
  if (!amtStr || Number(amtStr) <= 0) {
    outEl.value = "";
    msg("");
    return;
  }

  const pair = pairOf();
  if (pair.error) {
    outEl.value = "";
    msg(pair.error, "er");
    return;
  }

  try {
    outEl.value = "...";
    msg("Fetching quote...");

    const amountIn = parseUnits(amtStr, pair.from.decimals);
    const tokenIn = pair.buying ? pair.token.quoteToken : pair.token.address;

    const outRaw = await pub.readContract({
      address: pair.pool,
      abi: POOL_ABI,
      functionName: "quoteExactIn",
      args: [tokenIn, amountIn]
    });

    const outHuman = formatUnits(outRaw, pair.to.decimals);
    outEl.value = fmt(outHuman);

    const rate = Number(outHuman) / Number(amtStr);
    msg(`1 ${pair.from.symbol} ≈ ${fmt(rate)} ${pair.to.symbol}`);
  } catch (e) {
    console.error(e);
    outEl.value = "";
    msg("Quote failed: " + (e.shortMessage || e.message), "er");
  }
}

let timer;
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(runQuote, 400);
};

async function connect() {
  if (!window.ethereum) {
    msg("No wallet found", "er");
    return;
  }
  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    account = norm(accounts[0]);
    wallet = createWalletClient({ chain, transport: custom(window.ethereum) });
    $("connect").textContent = short(account);
    msg("Wallet connected");
  } catch (e) {
    msg(e.message || "Connection failed", "er");
  }
}

// Init
document.addEventListener("DOMContentLoaded", () => {
  SIDES.forEach(buildPicker);
  
  const walletBtn = $("connect");
  if (walletBtn) walletBtn.onclick = connect;

  const amt = $("amt");
  if (amt) amt.addEventListener("input", schedule);

  const flip = $("flip");
  if (flip) {
    flip.onclick = () => {
      [st.From, st.To] = [st.To, st.From];
      SIDES.forEach(renderPicker);
      schedule();
    };
  }

  msg("Ready · SDK 0.3.9");
});
