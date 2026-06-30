const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying TestUSD with wallet:", deployer.address);

  const TestUSD = await ethers.getContractFactory("TestUSD");
  const token = await TestUSD.deploy(deployer.address);
  await token.waitForDeployment();

  const address = await token.getAddress();
  console.log("\n✅ TestUSD deployed!");
  console.log("📋 TUSD_ADDRESS=" + address);
  console.log("\n👉 Paste that line into your .env file, then run: npm run deploy:dex");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
