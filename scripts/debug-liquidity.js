const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
  const provider = new ethers.JsonRpcProvider(process.env.ALCHEMY_SEPOLIA_URL);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

  const routerAbi = [
    "function addLiquidity(address tokenA, address tokenB, uint amountADesired, uint amountBDesired, uint amountAMin, uint amountBMin, address to, uint deadline) external returns (uint amountA, uint amountB, uint liquidity)",
  ];

  const router = new ethers.Contract(process.env.ROUTER_ADDRESS, routerAbi, wallet);

  const deadline = Math.floor(Date.now() / 1000) + 1200;
  const mcnAmount = ethers.parseUnits("10000", 18);
  const tusdAmount = ethers.parseUnits("5000", 6);

  console.log("Simulating addLiquidity call...\n");

  try {
    const result = await router.addLiquidity.staticCall(
      process.env.MYCOIN_ADDRESS,
      process.env.TUSD_ADDRESS,
      mcnAmount,
      tusdAmount,
      0,
      0,
      wallet.address,
      deadline
    );
    console.log("✅ SUCCESS — this would work:", result);
  } catch (err) {
    console.log("❌ REVERTED");
    console.log("Reason:", err.reason);
    console.log("Short message:", err.shortMessage);
    console.log("Error code:", err.code);
    console.log("Data:", err.data || err.info?.error?.data);
    console.log("\nFull error:");
    console.log(err);
  }
}

main();