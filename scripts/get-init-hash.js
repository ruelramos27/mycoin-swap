const { ethers } = require("hardhat");

async function main() {
  // Get the compiled bytecode of YOUR UniswapV2Pair contract
  const PairFactory = await ethers.getContractFactory("UniswapV2Pair");
  const bytecode = PairFactory.bytecode;

  const initCodeHash = ethers.keccak256(bytecode);

  console.log("Your Pair init code hash:");
  console.log(initCodeHash);
  console.log("\n👉 Compare this to the hardcoded value in:");
  console.log("   node_modules/@uniswap/v2-periphery/contracts/libraries/UniswapV2Library.sol");
  console.log("   (look for the 'hex' value around line 24)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
