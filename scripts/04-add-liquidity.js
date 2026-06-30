const { ethers } = require("hardhat");
require("dotenv").config();

// How much liquidity to seed (adjust to set your starting price)
const MCN_AMOUNT = "10000";  // 10,000 MCN
const TUSD_AMOUNT = "5000";  // 5,000 TUSD  →  starting price: 1 MCN = 0.5 TUSD

async function main() {
  const { MYCOIN_ADDRESS, TUSD_ADDRESS, ROUTER_ADDRESS } = process.env;

  if (!MYCOIN_ADDRESS || !TUSD_ADDRESS || !ROUTER_ADDRESS) {
    console.error("❌ Missing addresses in .env — make sure MYCOIN_ADDRESS, TUSD_ADDRESS, and ROUTER_ADDRESS are all filled in.");
    process.exit(1);
  }

  const [deployer] = await ethers.getSigners();
  console.log("Adding liquidity with wallet:", deployer.address);

  const mycoin = await ethers.getContractAt("MyCoin", MYCOIN_ADDRESS);
  const tusd = await ethers.getContractAt("TestUSD", TUSD_ADDRESS);
  const router = await ethers.getContractAt("UniswapV2Router02", ROUTER_ADDRESS);

  const mcnAmount = ethers.parseUnits(MCN_AMOUNT, 18);
  const tusdAmount = ethers.parseUnits(TUSD_AMOUNT, 6);

  console.log("\nApproving MCN...");
  let tx = await mycoin.approve(ROUTER_ADDRESS, mcnAmount);
  await tx.wait();

  console.log("Approving TUSD...");
  tx = await tusd.approve(ROUTER_ADDRESS, tusdAmount);
  await tx.wait();

  console.log("\nAdding liquidity (this creates the MCN/TUSD pool)...");
  const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

  tx = await router.addLiquidity(
    MYCOIN_ADDRESS,
    TUSD_ADDRESS,
    mcnAmount,
    tusdAmount,
    0,
    0,
    deployer.address,
    deadline
  );
  const receipt = await tx.wait();

  console.log("\n✅ Liquidity added! Pool created.");
  console.log("📋 Transaction:", receipt.hash);

  const factoryAddress = await router.factory();
  const factory = await ethers.getContractAt("UniswapV2Factory", factoryAddress);
  const pairAddress = await factory.getPair(MYCOIN_ADDRESS, TUSD_ADDRESS);

  console.log("\n📋 PAIR_ADDRESS=" + pairAddress);
  console.log("\n👉 Paste that into your .env, and into src/app.js");
  console.log("View pool on Etherscan: https://sepolia.etherscan.io/address/" + pairAddress);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
