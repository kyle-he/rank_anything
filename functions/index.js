/**
 * Firebase Functions for Rank Anything.
 *
 * HTTP callable function to calculate Kemeny–Young rankings.
 */

const functions = require('firebase-functions');
const {onRequest} = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { calculateRanking } = require('./kemeny');

// Initialize Firebase Admin
admin.initializeApp();

// Get Firestore client
const db = admin.firestore();

/**
* HTTP callable function to calculate Kemeny–Young ranking.
* 
* For Firebase callable functions, the request data is in request.data
* and we return an object for success or throw an error for failures.
*/
exports.calculateRanking = onRequest(async (req, res) => {
  // Set CORS headers
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  
  try {
    // Firebase callable functions wrap data in 'data' field
    const requestData = req.body || {};
    
    // Check if this is a Firebase callable function request
    let data;
    let isCallable = false;
    
    if (requestData.data) {
      data = requestData.data;
      isCallable = true;
    } else {
      // Fallback for direct HTTP calls
      data = requestData;
    }
    
    const listId = data.listId;
    
    if (!listId) {
      if (isCallable) {
        res.status(400).json({
          error: {
            message: 'listId is required',
            code: 'invalid-argument'
          }
        });
      } else {
        res.status(400).json({ error: 'listId is required' });
      }
      return;
    }
    
    // Get list to get items
    const listRef = db.collection('lists').doc(listId);
    const listDoc = await listRef.get();
    
    if (!listDoc.exists) {
      if (isCallable) {
        res.status(404).json({
          error: {
            message: 'List not found',
            code: 'not-found'
          }
        });
      } else {
        res.status(404).json({ error: 'List not found' });
      }
      return;
    }
    
    const listData = listDoc.data();
    const items = listData.items || [];
    
    if (items.length === 0) {
      if (isCallable) {
        res.status(400).json({
          error: {
            message: 'List has no items',
            code: 'invalid-argument'
          }
        });
      } else {
        res.status(400).json({ error: 'List has no items' });
      }
      return;
    }
    
    // Get all votes for this list
    const votesRef = db.collection('votes').where('listId', '==', listId);
    const votesSnapshot = await votesRef.get();
    
    const votes = [];
    votesSnapshot.forEach(doc => {
      const voteData = doc.data();
      votes.push({
        comparisons: voteData.comparisons || []
      });
    });
    
    if (votes.length === 0) {
      if (isCallable) {
        res.status(400).json({
          error: {
            message: 'No votes found for this list',
            code: 'invalid-argument'
          }
        });
      } else {
        res.status(400).json({ error: 'No votes found for this list' });
      }
      return;
    }
    
    // Calculate ranking
    const rankingItems = calculateRanking(votes, items);
    
    // Format result
    const rankingResult = rankingItems.map((item, i) => ({
      itemId: item,
      rank: i + 1
    }));
    
    // Cache result in results collection
    const resultsRef = db.collection('results').doc(listId);
    await resultsRef.set({
      listId: listId,
      ranking: rankingResult,
      calculatedAt: new Date()
    });
    
    // For Firebase callable functions, return data in 'result' field
    if (isCallable) {
      res.status(200).json({
        result: {
          ranking: rankingResult
        }
      });
    } else {
      // For regular HTTP calls, return the data directly
      res.status(200).json({
        ranking: rankingResult
      });
    }
    
  } catch (error) {
    console.error('Error in calculateRanking:', error);
    
    // Check if this is a callable function request
    const requestData = req.body || {};
    const isCallable = 'data' in requestData;
    
    if (isCallable) {
      res.status(500).json({
        error: {
          message: error.message,
          code: 'internal'
        }
      });
    } else {
      res.status(500).json({
        error: error.message
      });
    }
  }
});

