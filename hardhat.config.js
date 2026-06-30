require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    compilers: [
      { version: "0.8.20" },                                                          // MyCoin + TestUSD
      { version: "0.5.16", settings: { optimizer: { enabled: true, runs: 999999 } } }, // Uniswap V2 Core
      { version: "0.6.6", settings: { optimizer: { enabled: true, runs: 999999 } } },  // Uniswap V2 Router
    ],
  },
  networks: {
    sepolia: {
      url: process.env.ALCHEMY_SEPOLIA_URL,
      accounts: [process.env.PRIVATE_KEY],
    },
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
  },
};
