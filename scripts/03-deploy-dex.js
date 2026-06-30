const { ethers } = require("hardhat");

// Sepolia WETH address (official, used by the Router for ETH-based swaps)
const WETH_SEPOLIA = "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying DEX (Factory + Router) with wallet:", deployer.address);

  const Factory = await ethers.getContractFactory("UniswapV2Factory");
  const factory = await Factory.deploy(deployer.address);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log("\n✅ Factory deployed:", factoryAddress);

  const Router = await ethers.getContractFactory("UniswapV2Router02");
  const router = await Router.deploy(factoryAddress, WETH_SEPOLIA);
  await router.waitForDeployment();
  const routerAddress = await router.getAddress();
  console.log("✅ Router deployed:", routerAddress);

  console.log("\n📋 FACTORY_ADDRESS=" + factoryAddress);
  console.log("📋 ROUTER_ADDRESS=" + routerAddress);
  console.log("\n👉 Paste both lines into your .env file, then run: npm run add-liquidity");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
