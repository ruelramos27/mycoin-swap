# mycoin/swap

A Uniswap-style token swap dApp for the MyCoin (MCN) token, built on the real Uniswap V2 protocol and deployed to Sepolia testnet.

Swap between MCN and TUSD directly in the browser using a connected MetaMask wallet — no backend server, no database. All state lives on-chain.

---

## What's inside

| Layer | What it does |
|---|---|
| **Smart contracts** | MyCoin (ERC-20), TestUSD (ERC-20), and the official Uniswap V2 Factory + Router + Pair contracts |
| **Deploy scripts** | Numbered scripts that deploy each piece in order and create the MCN/TUSD liquidity pool |
| **Frontend** | A dark, terminal-style swap interface (Vite + vanilla JS + ethers.js) — connect wallet, see live pool reserves, get a quote, swap |

---

## File structure

```
mycoin-swap/
│
├── contracts/                     ← Solidity source files
│   ├── MyCoin.sol                 ← your ERC-20 token (MCN)
│   ├── TestUSD.sol                ← second token for the trading pair (TUSD)
│   ├── UniswapV2Factory.sol       ← thin wrapper importing the real Factory from node_modules
│   └── UniswapV2Router02.sol      ← thin wrapper importing the real Router from node_modules
│
├── scripts/                       ← deployment + debug scripts, run with Hardhat
│   ├── 01-deploy-mycoin.js        ← deploys MCN, mints 1,000,000 to you
│   ├── 02-deploy-tusd.js          ← deploys TUSD, mints 1,000,000 to you
│   ├── 03-deploy-dex.js           ← deploys Factory + Router (the DEX engine)
│   ├── 04-add-liquidity.js        ← creates the MCN/TUSD pool, seeds it with liquidity
│   ├── get-init-hash.js           ← computes your Pair contract's init code hash
│   └── debug-liquidity.js         ← standalone script to debug failed transactions
│
├── src/                           ← the website (built with Vite)
│   ├── index.html                 ← page structure — swap card, pool info, tx log
│   ├── style.css                  ← dark/terminal visual styling
│   └── app.js                     ← wallet connection, quotes, swap logic (ethers.js)
│
├── .env                           ← YOUR secrets — never share, never commit (gitignored)
├── .env.example                   ← template showing what .env needs
├── .gitignore                     ← excludes .env, node_modules, build output
├── hardhat.config.js              ← Solidity compiler + network config
├── vite.config.js                 ← frontend dev server config
├── package.json                   ← dependencies + npm script shortcuts
└── README.md                      ← this file
```

---

## How the pieces connect

```
contracts/  →  compiled by Hardhat  →  deployed via scripts/  →  addresses copied into .env
                                                                          │
                                                                          ▼
                                                          also pasted into src/app.js
                                                                          │
                                                                          ▼
                                                website (src/) calls them via ethers.js
```

Two separate places need your contract addresses:
- **`.env`** — used by the deploy/debug scripts (Node.js / Hardhat side)
- **`src/app.js`** — used by the website itself (browser side, can't read `.env`)

This is why addresses get pasted in twice — they're two different environments (your terminal vs. the browser).

---

## Setup — full walkthrough

### 1. Install
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Fill in `ALCHEMY_SEPOLIA_URL` and `PRIVATE_KEY` in `.env`.

### 3. Compile
```bash
npx hardhat compile
```

### 4. Deploy everything, in order
```bash
npx hardhat run scripts/01-deploy-mycoin.js --network sepolia
# copy MYCOIN_ADDRESS into .env

npx hardhat run scripts/02-deploy-tusd.js --network sepolia
# copy TUSD_ADDRESS into .env

npx hardhat run scripts/03-deploy-dex.js --network sepolia
# copy FACTORY_ADDRESS and ROUTER_ADDRESS into .env

npm run add-liquidity
# copy PAIR_ADDRESS into .env
```

### 5. Wire up the frontend
Open `src/app.js` and fill in the config block at the top with the same 4 contract addresses plus your Alchemy URL.

### 6. Run the site
```bash
npm run dev
```
Open `http://localhost:5173`.

---

## npm scripts reference

| Command | What it does |
|---|---|
| `npm run compile` | Compiles all Solidity contracts |
| `npm run deploy:mycoin` | Deploys the MyCoin token |
| `npm run deploy:tusd` | Deploys the TestUSD token |
| `npm run deploy:dex` | Deploys Factory + Router |
| `npm run add-liquidity` | Creates the pool and seeds liquidity |
| `npm run dev` | Starts the local website at localhost:5173 |
| `npm run build` | Builds a production-ready static site into `dist/` |

---

## Security notes

- `.env` is in `.gitignore` — it will never be committed if you push this to GitHub. Still, never share its contents in chat, screenshots, or anywhere public.
- The private key in `.env` belongs to your **deployer wallet**. Regular site visitors never expose their private key — MetaMask signs their transactions in-browser.
- This is all deployed to **Sepolia testnet** — none of the tokens or ETH involved have real value.
- Before any mainnet deployment, get your contracts audited and remove or restrict any owner-only functions you don't want active in production (e.g. `mint`).

---

## Troubleshooting

**"Artifact for contract not found"**
Run `npx hardhat compile` again — Hardhat needs the wrapper files in `contracts/` to know to compile the Uniswap source from `node_modules`.

**Swap fails with "TransferHelper: TRANSFER_FROM_FAILED"**
The Router doesn't have approval to move your tokens yet, or your balance is too low. The frontend handles approval automatically — if calling `addLiquidity` directly in a script, approve first.

**Quotes show "insufficient liquidity for this amount"**
You're trying to swap more than the pool can support without extreme slippage. Try a smaller amount, or add more liquidity to the pool.

**Website shows balances as "—"**
Check that all 5 values in `src/app.js`'s config block are filled in correctly (no placeholder text left over).
