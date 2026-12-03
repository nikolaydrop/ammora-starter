import {
  giwaSepoliaAutoRouteDeployment,
} from "@ammora-protocol/sdk";
import {
  createPublicClient, createWalletClient, custom, defineChain, encodeFunctionData, erc20Abi, fallback,
  formatEther, formatUnits, getAddress, http, isAddress, parseEther, parseUnits, zeroAddress,
} from "viem";

/* ===== TOKEN LIST ===== */
const TOKEN_LIST = [
  { symbol: "ETH",  name: "Ether (native)", address: null, decimals: 18, icon: "⟠" },
  { symbol: "tAMM", name: "tAmm Coin", address: "0x10b3cc2fc981277ada576891cf649d0aba768b06", decimals: 6, icon: "🪙", tag: "Graduated pool",
    pool: "0x1EF92A6a9BB4bBed2b385Dd5E688F88e7965BCf8", router: "0x4FC91b90087288520A7bB4aA7Ab5441bb4E9C496", quoteToken: "0x4200000000000000000000000000000000000006" },
];
const norm = (a) => (a ? getAddress(a.toLowerCase()) : null);
const TOKENS = TOKEN_LIST.map((t) => ({ ...t, native: !t.address, address: norm(t.address), pool: norm(t.pool), router: norm(t.router), quoteToken: norm(t.quoteToken) }));

const POOL_ABI = [{ type: "function", name: "quoteExactIn", stateMutability: "view",
  inputs: [{ name: "tokenIn", type: "address" }, { name: "amountIn", type: "uint256" }], outputs: [{ name: "amountOut", type: "uint256" }] }];

const CHAIN_ID = 91342;
const deployment = giwaSepoliaAutoRouteDeployment;
const RPC_URL = "https://sepolia-rpc.giwa.io";
const FALLBACK_RPC = "https://sepolia-rpc-flashblocks.giwa.io";
const RPC_URLS = [RPC_URL, FALLBACK_RPC];
const RPC_TIMEOUT_MS = 15000;

const chain = defineChain({
  id: CHAIN_ID,
  name: "GIWA Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: RPC_URLS } },
  blockExplorers: { default: { name: "Explorer", url: "https://sepolia-explorer.giwa.io" } },
});

const pub = createPublicClient({
  chain,
  transport: fallback(RPC_URLS.map((u) => http(u, { timeout: 7000, retryCount: 0 })), { retryCount: 0 }),
});

const GAS_RESERVE = parseEther("0.0005");

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const eth = window.ethereum;
let account = null, wallet = null, walletChain = null;

const short = (a) => `${a.slice(0, 6)}...${a.slice(-4)}`;
const explorer = (path) => `https://sepolia-explorer.giwa.io/${path}`;
const errText = (e) => (e?.code === 4001 || /user rejected|denied/i.test(e?.message ?? "") ? "Request rejected in the wallet." : e?.shortMessage ?? e?.message ?? String(e));
const fmt = (v) => { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumSignificantDigits: 7 }) : String(v); };
const fmtBal = (v) => { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 6 }) : String(v); };
const withTimeout = (p, ms, text) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(text)), ms))]);

function msg(text, cls = "", link = null) {
  const m = $("msg"); m.className = `status ${cls}`; m.replaceChildren(document.createTextNode(text));
  if (link) { const a = el("a", null, link.text); a.href = link.href; a.target = "_blank"; a.rel = "noopener"; m.append(document.createTextNode(" "), a); }
}
let retryFn = null;
const hideRetry = () => { retryFn = null; $("retry").hidden = true; };
const showRetry = (fn) => { retryFn = fn; $("retry").hidden = false; };
$("retry").onclick = () => retryFn?.();

const meta = new Map(TOKENS.filter((t) => t.address).map((t) => [t.address.toLowerCase(), { decimals: t.decimals, symbol: t.symbol, name: t.name }]));
const tokenMeta = async (a) => {
  const k = a.toLowerCase();
  if (meta.has(k)) return meta.get(k);
  let decimals;
  try { decimals = await pub.readContract({ address: a, abi: erc20Abi, functionName: "decimals" }); }
  catch (e) {
    if (/returned no data/i.test(e?.message ?? "")) throw new Error(`${short(a)} is not a token contract on GIWA Sepolia. Check the address.`);
    throw e;
  }
  const [symbol, name] = await Promise.all(["symbol", "name"].map((f) => pub.readContract({ address: a, abi: erc20Abi, functionName: f }).catch(() => null)));
  const m = { decimals, symbol: symbol ?? short(a), name: name ?? "Token" };
  meta.set(k, m);
  return m;
};

const SIDES = ["From", "To"];
const st = { From: { index: 0 }, To: { index: 1 } };
const customMeta = { From: null, To: null };
const ui = (s) => ({ root: $("pick" + s), box: $("custom" + s), addr: $("addr" + s), info: $("info" + s) });
function tokenOf(s) {
  const i = st[s].index;
  if (i >= 0) return TOKENS[i];
  const m = customMeta[s], a = ui(s).addr.value.trim();
  return m && isAddress(a) ? { custom: true, native: false, address: norm(a), symbol: m.symbol, name: m.name, decimals: m.decimals } : null;
}
const closeMenus = () => {
  for (const m of document.querySelectorAll(".menu")) m.hidden = true;
  for (const b of document.querySelectorAll(".pickbtn")) b.setAttribute("aria-expanded", "false");
};
function renderPicker(s) {
  const { root, box } = ui(s), i = st[s].index, t = i >= 0 ? TOKENS[i] : null;
  root.querySelector(".pickbtn").replaceChildren(el("span", "ti", t ? t.icon : "➕"), el("span", "ts", t ? t.symbol : (customMeta[s]?.symbol ?? "Custom")), el("span", "chev", "▾"));
  box.classList.toggle("show", i < 0);
}
function buildPicker(s) {
  const btn = el("button", "pickbtn"); btn.type = "button";
  btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
  const menu = el("ul", "menu"); menu.setAttribute("role", "listbox"); menu.hidden = true;
  const add = (i, icon, symbol, name) => {
    const li = el("li", "opt"); li.setAttribute("role", "option"); li.tabIndex = 0;
    const tm = el("span", "tm"); tm.append(el("b", null, symbol), el("small", null, name));
    li.append(el("span", "ti", icon), tm);
    const pick = () => { st[s].index = i; renderPicker(s); closeMenus(); if (i < 0) ui(s).addr.focus(); refreshBalances(); schedule(); };
    li.onclick = pick;
    li.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } };
    menu.append(li);
  };
  TOKENS.forEach((t, i) => add(i, t.icon, t.symbol, t.name));
  add(-1, "➕", "Custom token", "Paste a contract address");
  btn.onclick = (e) => { e.stopPropagation(); const open = menu.hidden; closeMenus(); menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); };
  ui(s).root.replaceChildren(btn, menu);
  renderPicker(s);
}
document.addEventListener("click", (e) => { if (!e.target.closest(".picker")) closeMenus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });

async function readCustom(s) {
  const { addr, info } = ui(s), a = addr.value.trim();
  customMeta[s] = null; renderPicker(s); info.textContent = "";
  if (!a) return;
  if (!isAddress(a)) { if (a.length >= 42) info.textContent = "Invalid address."; return; }
  info.textContent = "Reading token...";
  try {
    const m = await tokenMeta(a);
    if (addr.value.trim() !== a) return;
    customMeta[s] = m; renderPicker(s);
    info.textContent = `${m.symbol} · ${m.name} · ${m.decimals} decimals`;
    refreshBalances(); schedule();
  } catch (e) {
    if (addr.value.trim() === a) info.textContent = "Could not read this token.";
  }
}

$("flip").onclick = () => {
  [st.From, st.To] = [st.To, st.From];
  [customMeta.From, customMeta.To] = [customMeta.To, customMeta.From];
  const a = ui("From"), b = ui("To");
  [a.addr.value, b.addr.value] = [b.addr.value, a.addr.value];
  [a.info.textContent, b.info.textContent] = [b.info.textContent, a.info.textContent];
  SIDES.forEach(renderPicker);
  refreshBalances(); schedule();
};

const syncChips = () => { for (const b of document.querySelectorAll(".sbtn")) b.classList.toggle("on", Number(b.dataset.v) === Number($("slip").value)); };
for (const b of document.querySelectorAll(".sbtn")) b.onclick = () => { $("slip").value = b.dataset.v; syncChips(); schedule(); };
$("slip").addEventListener("input", syncChips);
function readSlippageBps() {
  const slip = Number($("slip").value);
  if (!(slip > 0 && slip <= 50)) throw new Error("Slippage must be between 0 and 50 percent.");
  return Math.round(slip * 100);
}
function readAmount() {
  const v = $("amt").value.trim().replace(",", ".");
  if (!v) return null;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(v)) throw new Error("Enter a valid number");
  return Number(v) > 0 ? v : null;
}

function pairOf() {
  const a = tokenOf("From"), b = tokenOf("To");
  if (!a || !b) return { error: "Pick both tokens." };
  if (a.native === b.native && (a.native || a.address === b.address)) return { error: "Choose two different tokens." };
  const token = a.native ? b : b.native ? a : null;
  if (!token) return { error: "Only ETH pairs are available." };
  if (!token.pool || !token.router) return { error: `No pool configured for ${token.symbol}.` };
  return { buying: a.native, token, pool: token.pool, router: token.router, from: a, to: b };
}
const quoteRaw = (pair, amountIn) => withTimeout(
  pub.readContract({ address: pair.pool, abi: POOL_ABI, functionName: "quoteExactIn", args: [pair.buying ? pair.token.quoteToken : pair.token.address, amountIn] }),
  RPC_TIMEOUT_MS, "RPC timeout");

const fit = (inp) => {
  inp.style.fontSize = "";
  let fs = parseFloat(getComputedStyle(inp).fontSize);
  while (inp.scrollWidth > inp.clientWidth && fs > 13) { fs -= 1; inp.style.fontSize = fs + "px"; }
};
const setOut = (v) => { const o = $("amountTo"); o.value = v; fit(o); };
const setInfo = (d) => { $("info").hidden = !d; if (d) { $("iRate").textContent = d.rate; $("iMin").textContent = d.min; $("iSlip").textContent = d.slip; } };
let seq = 0;
async function runQuote(keepStatus = false) {
  const my = ++seq;
  const live = () => my === seq;
  const reset = (t = "", cls = "") => { if (live()) { setOut(""); setInfo(null); if (!keepStatus || t) msg(t, cls); } };
  hideRetry();
  let amtStr;
  try { amtStr = readAmount(); } catch (e) { return reset(e.message, "er"); }
  if (!amtStr) return reset();
  const pair = pairOf();
  if (pair.error) return reset(pair.error, "er");
  try {
    setOut("..."); setInfo(null); if (!keepStatus) msg("");
    const bps = readSlippageBps();
    const amountIn = parseUnits(amtStr, pair.from.decimals);
    const outRaw = await quoteRaw(pair, amountIn);
    if (!live()) return;
    const outHuman = formatUnits(outRaw, pair.to.decimals);
    setOut(fmt(outHuman));
    setInfo({
      rate: `1 ${pair.from.symbol} ≈ ${fmt(Number(outHuman) / Number(amtStr))} ${pair.to.symbol}`,
      min: `${fmt(formatUnits((outRaw * BigInt(10000 - bps)) / 10000n, pair.to.decimals))} ${pair.to.symbol}`,
      slip: `${bps / 100}%`
    });
  } catch (e) {
    if (!live()) return;
    reset(`Quote failed: ${errText(e)}`, "er");
    showRetry(runQuote);
  }
}
let timer;
const schedule = () => { clearTimeout(timer); timer = setTimeout(runQuote, 300); };
for (const id of ["amt", "slip", "addrFrom", "addrTo"]) $(id).addEventListener("input", schedule);
$("amt").addEventListener("input", () => fit($("amt")));
window.addEventListener("resize", () => { fit($("amt")); fit($("amountTo")); });
for (const s of SIDES) ui(s).addr.addEventListener("input", () => readCustom(s));

function setAccount(a) {
  account = a ? norm(a) : null;
  $("wallet").textContent = account ? short(account) : "Connect wallet";
  refreshBalances();
}

async function connect() {
  if (!eth) return msg("No wallet found", "er");
  try {
    const accounts = await eth.request({ method: "eth_requestAccounts" });
    setAccount(accounts[0]);
    wallet = createWalletClient({ chain, transport: custom(eth) });
    const chainId = await eth.request({ method: "eth_chainId" });
    walletChain = Number(chainId);
    if (walletChain !== CHAIN_ID) msg("Please switch to GIWA Sepolia", "er");
  } catch (e) {
    msg(errText(e), "er");
  }
}
$("wallet").onclick = connect;

async function refreshBalances() {
  // simplified for now
}

// Init
SIDES.forEach(buildPicker);
syncChips();
msg("Ready (SDK 0.3.9)");
