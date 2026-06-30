import { ethers } from "https://esm.sh/ethers@6.11.0";

// ════════════════════════════════════════════════════════════════
//  CONFIG — paste your deployed addresses here
// ════════════════════════════════════════════════════════════════
const MYCOIN_ADDRESS = "0x772738D8056F1B2046C6a91daf47C5F242bD7085";
const TUSD_ADDRESS = "0x691185C9abD8E5dD9caC98e8041157507eA5ae87";
const ROUTER_ADDRESS = "0xf5eC154b9808F7d94D0c018eC1304D78Ab4c16Cd";
const PAIR_ADDRESS = "0x952118CEA6D508f622eE61E2c1bcE0729bF82715";
const ALCHEMY_URL = "https://eth-sepolia.g.alchemy.com/v2/VEZRSlP8F2SHFWeMUHZao";

const SEPOLIA_CHAIN_ID = "0xaa36a7";

// ── ABIs (minimal — only what we use) ─────────────────────────────
const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

const ROUTER_ABI = [
  "function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)",
  "function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)",
];

const PAIR_ABI = [
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
  "function token1() view returns (address)",
];

// ── Token registry ─────────────────────────────────────────────────
const TOKENS = {
  MCN: { address: MYCOIN_ADDRESS, decimals: 18, dotClass: "mcn-dot" },
  TUSD: { address: TUSD_ADDRESS, decimals: 6, dotClass: "tusd-dot" },
};

// ── State ────────────────────────────────────────────────────────
let provider = null;
let signer = null;
let userAddress = null;
let fromToken = "MCN";
let toToken = "TUSD";
let slippage = 0.5;
const txHistory = [];

// Read-only provider for data that doesn't need a connected wallet
const readProvider = new ethers.JsonRpcProvider(ALCHEMY_URL);

// ════════════════════════════════════════════════════════════════
//  WALLET CONNECTION
// ════════════════════════════════════════════════════════════════
window.connectWallet = async function () {
  if (!window.ethereum) {
    alert("MetaMask not found!\n\nInstall it from https://metamask.io then refresh.");
    return;
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_CHAIN_ID }],
    });
  } catch (err) {
    if (err.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: SEPOLIA_CHAIN_ID,
          chainName: "Sepolia Testnet",
          rpcUrls: ["https://rpc.sepolia.org"],
          nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          blockExplorerUrls: ["https://sepolia.etherscan.io"],
        }],
      });
    }
  }

  try {
    provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    signer = await provider.getSigner();
    userAddress = await signer.getAddress();

    const btn = document.getElementById("connectBtn");
    btn.classList.add("connected");
    document.getElementById("connectLabel").textContent = shortAddr(userAddress);

    document.getElementById("swapBtn").disabled = false;
    updateSwapButtonLabel();

    await refreshAll();

    window.ethereum.on("accountsChanged", () => location.reload());
    window.ethereum.on("chainChanged", () => location.reload());

  } catch (err) {
    console.error(err);
    alert("Connection failed: " + (err.message || err));
  }
};

// ════════════════════════════════════════════════════════════════
//  TOKEN SELECTION / FLIP
// ════════════════════════════════════════════════════════════════
window.toggleTokenList = function (side) {
  // Simple toggle between MCN/TUSD since we only have one pair
  if (side === "from") {
    fromToken = fromToken === "MCN" ? "TUSD" : "MCN";
    toToken = fromToken === "MCN" ? "TUSD" : "MCN";
  } else {
    toToken = toToken === "MCN" ? "TUSD" : "MCN";
    fromToken = toToken === "MCN" ? "TUSD" : "MCN";
  }
  renderTokenSelectors();
  onAmountChange();
  refreshBalances();
};

window.flipTokens = function () {
  [fromToken, toToken] = [toToken, fromToken];
  renderTokenSelectors();
  document.getElementById("fromAmount").value = "";
  document.getElementById("toAmount").value = "";
  refreshBalances();
  updateRate();
};

function renderTokenSelectors() {
  document.getElementById("fromTokenSymbol").textContent = fromToken;
  document.getElementById("toTokenSymbol").textContent = toToken;
  document.querySelector("#fromTokenBtn .token-dot").className =
    "token-dot " + TOKENS[fromToken].dotClass;
  document.querySelector("#toTokenBtn .token-dot").className =
    "token-dot " + TOKENS[toToken].dotClass;
}

// ════════════════════════════════════════════════════════════════
//  SLIPPAGE
// ════════════════════════════════════════════════════════════════
window.setSlippage = function (btn, val) {
  slippage = val;
  document.querySelectorAll(".slip-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
};

// ════════════════════════════════════════════════════════════════
//  MAX BUTTON
// ════════════════════════════════════════════════════════════════
window.setMax = async function () {
  if (!userAddress) return;
  const token = TOKENS[fromToken];
  const contract = new ethers.Contract(token.address, ERC20_ABI, readProvider);
  const bal = await contract.balanceOf(userAddress);
  document.getElementById("fromAmount").value = ethers.formatUnits(bal, token.decimals);
  onAmountChange();
};

// ════════════════════════════════════════════════════════════════
//  QUOTE / RATE CALCULATION
// ════════════════════════════════════════════════════════════════
window.onAmountChange = function () {
  clearTimeout(window._quoteDebounce);
  window._quoteDebounce = setTimeout(updateRate, 300);
};

async function updateRate() {
  const fromAmountStr = document.getElementById("fromAmount").value;
  const rateEl = document.getElementById("rateText");
  const toAmountEl = document.getElementById("toAmount");

  if (!fromAmountStr || parseFloat(fromAmountStr) <= 0) {
    toAmountEl.value = "";
    rateEl.textContent = userAddress ? "enter an amount" : "connect wallet to see live rate";
    return;
  }

  try {
    const router = new ethers.Contract(ROUTER_ADDRESS, ROUTER_ABI, readProvider);
    const fromT = TOKENS[fromToken];
    const toT = TOKENS[toToken];

    const amountIn = ethers.parseUnits(fromAmountStr, fromT.decimals);
    const path = [fromT.address, toT.address];

    const amounts = await router.getAmountsOut(amountIn, path);
    const amountOut = amounts[1];
    const formatted = ethers.formatUnits(amountOut, toT.decimals);

    toAmountEl.value = parseFloat(formatted).toFixed(6);

    const rate = parseFloat(formatted) / parseFloat(fromAmountStr);
    flickerText(rateEl, `1 ${fromToken} ≈ ${rate.toFixed(6)} ${toToken}`);

  } catch (err) {
    console.error(err);
    flickerText(rateEl, "insufficient liquidity for this amount");
    toAmountEl.value = "";
  }
}

function flickerText(el, text) {
  el.classList.remove("rate-flicker");
  void el.offsetWidth; // restart animation
  el.classList.add("rate-flicker");
  el.textContent = text;
}

// ════════════════════════════════════════════════════════════════
//  EXECUTE SWAP
// ════════════════════════════════════════════════════════════════
window.executeSwap = async function () {
  if (!signer) return;

  const fromAmountStr = document.getElementById("fromAmount").value;
  if (!fromAmountStr || parseFloat(fromAmountStr) <= 0) {
    showStatus("Enter an amount first.", "error");
    return;
  }

  const fromT = TOKENS[fromToken];
  const toT = TOKENS[toToken];
  const amountIn = ethers.parseUnits(fromAmountStr, fromT.decimals);

  try {
    const tokenContract = new ethers.Contract(fromT.address, ERC20_ABI, signer);
    const router = new ethers.Contract(ROUTER_ADDRESS, ROUTER_ABI, signer);

    // Check allowance, approve if needed
    const allowance = await tokenContract.allowance(userAddress, ROUTER_ADDRESS);
    if (allowance < amountIn) {
      showStatus("Approving token spend…", "loading");
      const approveTx = await tokenContract.approve(ROUTER_ADDRESS, amountIn);
      await approveTx.wait();
    }

    // Get expected output and apply slippage tolerance
    const path = [fromT.address, toT.address];
    const amounts = await router.getAmountsOut(amountIn, path);
    const expectedOut = amounts[1];
    const minOut = (expectedOut * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;

    const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

    showStatus("Confirm the swap in MetaMask…", "loading");
    const swapTx = await router.swapExactTokensForTokens(
      amountIn, minOut, path, userAddress, deadline
    );

    showStatus(`Swap submitted — waiting for confirmation…<br><a href="https://sepolia.etherscan.io/tx/${swapTx.hash}" target="_blank">view on etherscan ↗</a>`, "loading");

    await swapTx.wait();

    showStatus(`✅ swapped ${fromAmountStr} ${fromToken} → ${toToken}<br><a href="https://sepolia.etherscan.io/tx/${swapTx.hash}" target="_blank">view on etherscan ↗</a>`, "success");

    addTxToLog({
      from: fromToken,
      to: toToken,
      amountIn: fromAmountStr,
      amountOut: ethers.formatUnits(expectedOut, toT.decimals),
      hash: swapTx.hash,
      time: new Date().toLocaleTimeString(),
    });

    document.getElementById("fromAmount").value = "";
    document.getElementById("toAmount").value = "";
    await refreshAll();

  } catch (err) {
    console.error(err);
    showStatus("Swap failed: " + (err.reason || err.shortMessage || err.message), "error");
  }
};

// ════════════════════════════════════════════════════════════════
//  REFRESH — balances + pool reserves
// ════════════════════════════════════════════════════════════════
async function refreshAll() {
  await Promise.all([refreshBalances(), refreshReserves()]);
}

async function refreshBalances() {
  if (!userAddress) return;
  try {
    const fromT = TOKENS[fromToken];
    const toT = TOKENS[toToken];

    const fromContract = new ethers.Contract(fromT.address, ERC20_ABI, readProvider);
    const toContract = new ethers.Contract(toT.address, ERC20_ABI, readProvider);

    const [fromBal, toBal] = await Promise.all([
      fromContract.balanceOf(userAddress),
      toContract.balanceOf(userAddress),
    ]);

    document.getElementById("fromBalance").textContent =
      `balance: ${parseFloat(ethers.formatUnits(fromBal, fromT.decimals)).toLocaleString()}`;
    document.getElementById("toBalance").textContent =
      `balance: ${parseFloat(ethers.formatUnits(toBal, toT.decimals)).toLocaleString()}`;
  } catch (err) {
    console.error("Balance refresh failed:", err);
  }
}

async function refreshReserves() {
  try {
    const pair = new ethers.Contract(PAIR_ADDRESS, PAIR_ABI, readProvider);
    const [reserve0, reserve1] = await pair.getReserves();
    const token0 = await pair.token0();

    const isToken0Mcn = token0.toLowerCase() === MYCOIN_ADDRESS.toLowerCase();
    const mcnReserve = isToken0Mcn ? reserve0 : reserve1;
    const tusdReserve = isToken0Mcn ? reserve1 : reserve0;

    const mcnFormatted = ethers.formatUnits(mcnReserve, 18);
    const tusdFormatted = ethers.formatUnits(tusdReserve, 6);

    document.getElementById("mcnReserve").textContent =
      parseFloat(mcnFormatted).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " MCN";
    document.getElementById("tusdReserve").textContent =
      parseFloat(tusdFormatted).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " TUSD";

    const price = parseFloat(tusdFormatted) / parseFloat(mcnFormatted);
    document.getElementById("poolPrice").textContent = price.toFixed(6) + " TUSD";

    document.getElementById("tickerReserves").textContent =
      `${parseFloat(mcnFormatted).toLocaleString(undefined, {maximumFractionDigits:0})} MCN / ${parseFloat(tusdFormatted).toLocaleString(undefined, {maximumFractionDigits:0})} TUSD`;

    document.getElementById("pairLink").href = `https://sepolia.etherscan.io/address/${PAIR_ADDRESS}`;

  } catch (err) {
    console.error("Reserve refresh failed:", err);
  }
}

window.refreshAll = refreshAll;

// ════════════════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════════════════
function updateSwapButtonLabel() {
  document.getElementById("swapBtn").textContent = "swap";
}

function showStatus(msg, type) {
  const el = document.getElementById("swapStatus");
  el.innerHTML = msg;
  el.className = `status-msg ${type}`;
  el.classList.remove("hidden");
}

function addTxToLog(tx) {
  txHistory.unshift(tx);
  const log = document.getElementById("txLog");
  log.innerHTML = txHistory.map(t => `
    <div class="tx-item">
      <div>
        <div class="tx-main">${t.amountIn} ${t.from} → ${parseFloat(t.amountOut).toFixed(4)} ${t.to}</div>
        <div class="tx-meta">${t.time}</div>
      </div>
      <a class="tx-link" href="https://sepolia.etherscan.io/tx/${t.hash}" target="_blank">${t.hash.slice(0,8)}... ↗</a>
    </div>
  `).join("");
}

function shortAddr(addr) {
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

// ── Initial render ─────────────────────────────────────────────
renderTokenSelectors();
refreshReserves();
