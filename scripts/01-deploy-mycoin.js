const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying MyCoin with wallet:", deployer.address);
  console.log("Wallet balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

  const MyCoin = await ethers.getContractFactory("MyCoin");
  const token = await MyCoin.deploy(deployer.address);
  await token.waitForDeployment();

  const address = await token.getAddress();
  console.log("\n✅ MyCoin deployed!");
  console.log("📋 MYCOIN_ADDRESS=" + address);
  console.log("\n👉 Paste that line into your .env file, then run: npm run deploy:tusd");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
