/*const express = require('express');

const app = express();

app.listen(4000, () => {
	console.log("server is running")
})*/

// backend/server.js
// This is a Node.js Express server for blockchain integration

// 1. INSTALL DEPENDENCIES FIRST:
// npm install express cors ethers dotenv

const express = require('express');
const cors = require('cors');
const { ethers } = require('ethers');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Connect to Ethereum network (Sepolia testnet)
// You'll need an Infura or Alchemy API key
const provider = new ethers.JsonRpcProvider(
  process.env.ETHEREUM_RPC_URL || 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY'
);

// ============================================
// ROUTE 1: Get balance of an address
// ============================================
app.get('/api/balance/:address', async (req, res) => {
  try {
    const { address } = req.params;
    
    // Validate address
    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: 'Invalid Ethereum address' });
    }

    // Get balance in Wei
    const balanceWei = await provider.getBalance(address);
    
    // Convert to ETH
    const balanceEth = ethers.formatEther(balanceWei);

    res.json({
      address,
      balance: balanceEth,
      balanceWei: balanceWei.toString(),
      network: 'sepolia'
    });
  } catch (error) {
    console.error('Error fetching balance:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ROUTE 2: Get transaction history
// ============================================
app.get('/api/transactions/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const limit = parseInt(req.query.limit) || 10;

    if (!ethers.isAddress(address)) {
      return res.status(400).json({ error: 'Invalid Ethereum address' });
    }

    // Get latest block number
    const latestBlock = await provider.getBlockNumber();
    
    // Note: This is a simplified version
    // In production, use Etherscan API or index transactions in your database
    const transactions = [];
    const startBlock = Math.max(0, latestBlock - 1000);

    for (let i = latestBlock; i >= startBlock && transactions.length < limit; i--) {
      const block = await provider.getBlock(i, true);
      if (block && block.transactions) {
        for (const tx of block.transactions) {
          if (tx.from.toLowerCase() === address.toLowerCase() || 
              tx.to?.toLowerCase() === address.toLowerCase()) {
            transactions.push({
              hash: tx.hash,
              from: tx.from,
              to: tx.to,
              value: ethers.formatEther(tx.value),
              blockNumber: i,
              timestamp: block.timestamp
            });
            if (transactions.length >= limit) break;
          }
        }
      }
    }

    res.json({ transactions, address });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ROUTE 3: Get transaction details
// ============================================
app.get('/api/transaction/:hash', async (req, res) => {
  try {
    const { hash } = req.params;

    // Get transaction
    const tx = await provider.getTransaction(hash);
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // Get receipt for status
    const receipt = await provider.getTransactionReceipt(hash);

    res.json({
      hash: tx.hash,
      from: tx.from,
      to: tx.to,
      value: ethers.formatEther(tx.value),
      gasPrice: ethers.formatUnits(tx.gasPrice, 'gwei'),
      gasLimit: tx.gasLimit.toString(),
      nonce: tx.nonce,
      blockNumber: tx.blockNumber,
      status: receipt ? (receipt.status === 1 ? 'success' : 'failed') : 'pending',
      gasUsed: receipt ? receipt.gasUsed.toString() : null
    });
  } catch (error) {
    console.error('Error fetching transaction:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ROUTE 4: Estimate gas for transaction
// ============================================
app.post('/api/estimate-gas', async (req, res) => {
  try {
    const { from, to, value } = req.body;

    if (!ethers.isAddress(from) || !ethers.isAddress(to)) {
      return res.status(400).json({ error: 'Invalid address' });
    }

    const gasEstimate = await provider.estimateGas({
      from,
      to,
      value: ethers.parseEther(value.toString())
    });

    const gasPrice = await provider.getFeeData();

    res.json({
      gasLimit: gasEstimate.toString(),
      gasPrice: ethers.formatUnits(gasPrice.gasPrice, 'gwei'),
      estimatedCost: ethers.formatEther(gasEstimate * gasPrice.gasPrice)
    });
  } catch (error) {
    console.error('Error estimating gas:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ROUTE 5: Get network info
// ============================================
app.get('/api/network', async (req, res) => {
  try {
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    const gasPrice = await provider.getFeeData();

    res.json({
      chainId: network.chainId.toString(),
      name: network.name,
      blockNumber,
      gasPrice: ethers.formatUnits(gasPrice.gasPrice, 'gwei')
    });
  } catch (error) {
    console.error('Error fetching network info:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// Health check
// ============================================
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Blockchain backend is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Connected to Ethereum network`);
});

// Error handling
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
});