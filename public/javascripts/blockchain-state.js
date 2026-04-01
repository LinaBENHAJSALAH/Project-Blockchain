// Global Blockchain State - Shared across all pages
// Uses localStorage to persist data between page navigations

var BlockchainState = (function() {
    var STORAGE_KEY = 'blockchain_state';
    
    // Default initial state
    function getDefaultState() {
        var wallet = generateNewWallet();
        var initialTransactions = [
            {
                id: 'TX001',
                sender: 'GENESIS',
                receiver: wallet.publicKey,
                amount: 50.00,
                timestamp: '2024-01-01 10:00:00',
                signature: 'genesis_signature_001'
            },
            {
                id: 'TX002',
                sender: 'GENESIS',
                receiver: wallet.publicKey,
                amount: 30.00,
                timestamp: '2024-01-01 10:05:00',
                signature: 'genesis_signature_002'
            },
            {
                id: 'TX003',
                sender: 'GENESIS',
                receiver: wallet.publicKey,
                amount: 20.00,
                timestamp: '2024-01-01 10:10:00',
                signature: 'genesis_signature_003'
            }
        ];
        
        // Create genesis block with initial transactions
        var genesisBlock = {
            number: 1,
            previousHash: '0000000000000000000000000000000000000000000000000000000000000000',
            transactions: initialTransactions,
            transactionsHash: hashTransactions(initialTransactions),
            nonce: 0,
            hash: '',
            mined: false
        };
        genesisBlock.hash = calculateBlockHash(genesisBlock);
        
        return {
            wallet: wallet,
            transactions: initialTransactions.slice(), // Copy for portfolio
            blocks: [genesisBlock],
            currentBlockTransactions: [], // Transactions waiting to be added to current block
            txCounter: 3
        };
    }
    
    function generateNewWallet() {
        var privateKey = generateRandomHex(64);
        var publicKey = CryptoJS.SHA256(privateKey).toString();
        // HASH160 = RIPEMD160(SHA256(publicKey)) - simulated with double SHA256
        var sha256Hash = CryptoJS.SHA256(publicKey).toString();
        var hash160 = CryptoJS.SHA256(sha256Hash).toString().substring(0, 40); // Simulate RIPEMD160 output (40 hex chars)
        
        return {
            privateKey: privateKey,
            publicKey: publicKey,
            address: hash160,
            balance: 100.00
        };
    }
    
    function generateRandomHex(length) {
        var result = '';
        var characters = '0123456789abcdef';
        for (var i = 0; i < length; i++) {
            result += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        return result;
    }
    
    function hashTransactions(transactions) {
        var txData = transactions.map(function(tx) {
            return tx.id + tx.sender + tx.receiver + tx.amount + tx.timestamp;
        }).join(''); 
        //console.log('tx.data to hash:', txData);
        return CryptoJS.SHA256(txData).toString();
    }
    
    function calculateBlockHash(block) {
        var data = block.number.toString() + 
                   block.previousHash + 
                   block.transactionsHash + 
                   block.nonce.toString();
        return CryptoJS.SHA256(data).toString();
    }
    
    // Load state from localStorage
    function loadState() {
        try {
            var saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {
            console.log('Error loading state:', e);
        }
        return getDefaultState();
    }
    
    // Save state to localStorage
    function saveState(state) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.log('Error saving state:', e);
        }
    }
    
    // Public API
    return {
        getState: function() {
            return loadState();
        },
        
        saveState: function(state) {
            saveState(state);
        },
        
        resetState: function() {
            var newState = getDefaultState();
            saveState(newState);
            return newState;
        },
        
        getWallet: function() {
            return loadState().wallet;
        },
        
        updateWalletBalance: function(newBalance) {
            var state = loadState();
            state.wallet.balance = newBalance;
            saveState(state);
        },
        
        getTransactions: function() {
            return loadState().transactions;
        },
        
        addTransaction: function(transaction) {
            var state = loadState();
            state.txCounter++;
            transaction.id = 'TX' + String(state.txCounter).padStart(3, '0');
            
            // Add to portfolio transactions
            state.transactions.push(transaction);
            
            // Update wallet balance based on public key
            if (transaction.sender === state.wallet.publicKey) {
                // I am sending - subtract from balance
                state.wallet.balance -= transaction.amount;
            }
            if (transaction.receiver === state.wallet.publicKey) {
                // I am receiving - add to balance
                state.wallet.balance += transaction.amount;
            }
            
            // Add to current block or create new block if needed
            var lastBlock = state.blocks[state.blocks.length - 1];
            
            if (lastBlock.mined) {
                // Create new block
                var newBlock = {
                    number: lastBlock.number + 1,
                    previousHash: lastBlock.hash,
                    transactions: [transaction],
                    transactionsHash: '',
                    nonce: 0,
                    hash: '',
                    mined: false
                };
                newBlock.transactionsHash = hashTransactions(newBlock.transactions);
                newBlock.hash = calculateBlockHash(newBlock);
                state.blocks.push(newBlock);
            } else {
                // Add to current block
                lastBlock.transactions.push(transaction);
                lastBlock.transactionsHash = hashTransactions(lastBlock.transactions);
                lastBlock.hash = calculateBlockHash(lastBlock);
            }
            
            saveState(state);
            return transaction;
        },
        
        getBlocks: function() {
            return loadState().blocks;
        },
        
        mineBlock: function(blockIndex) {
            var state = loadState();
            var block = state.blocks[blockIndex];
            
            if (!block) return null;
            
            // Mining - find nonce that gives hash starting with '0000'
            var pattern = '0000';
            for (var nonce = 0; nonce < 1000000; nonce++) {
                block.nonce = nonce;
                block.hash = calculateBlockHash(block);
                if (block.hash.substring(0, 4) === pattern) {
                    block.mined = true;
                    block.needsMining = false;
                    
                    // Create next empty block if this was the last one
                    if (blockIndex === state.blocks.length - 1) {
                        var newBlock = {
                            number: block.number + 1,
                            previousHash: block.hash,
                            transactions: [],
                            transactionsHash: hashTransactions([]),
                            nonce: 0,
                            hash: '',
                            mined: false
                        };
                        newBlock.hash = calculateBlockHash(newBlock);
                        state.blocks.push(newBlock);
                    }
                    
                    saveState(state);
                    return block;
                }
            }
            return null;
        },
        
        hashTransactions: hashTransactions,
        calculateBlockHash: calculateBlockHash,
        generateRandomHex: generateRandomHex
    };
})();
