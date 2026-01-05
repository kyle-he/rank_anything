/**
 * Kemeny–Young voting method implementation.
 *
 * The Kemeny–Young method finds the ranking that minimizes the sum of
 * Kendall tau distances to all voters' rankings.
 */

/**
 * Calculate Kendall tau distance between two rankings.
 * 
 * @param {string[]} ranking1 - First ranking (array of item IDs)
 * @param {string[]} ranking2 - Second ranking (array of item IDs)
 * @returns {number} Number of pairwise disagreements
 */
function kendallTauDistance(ranking1, ranking2) {
  // Create position maps
  const pos1 = {};
  const pos2 = {};
  
  ranking1.forEach((item, i) => {
    pos1[item] = i;
  });
  
  ranking2.forEach((item, i) => {
    pos2[item] = i;
  });
  
  const items = [...new Set([...ranking1, ...ranking2])];
  let distance = 0;
  
  // Count disagreements for all pairs
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const itemA = items[i];
      const itemB = items[j];
      
      // Skip if either item not in both rankings
      if (!(itemA in pos1) || !(itemB in pos1)) continue;
      if (!(itemA in pos2) || !(itemB in pos2)) continue;
      
      // Check if order is different
      const order1 = pos1[itemA] < pos1[itemB];
      const order2 = pos2[itemA] < pos2[itemB];
      
      if (order1 !== order2) {
        distance++;
      }
    }
  }
  
  return distance;
}

/**
 * Convert pairwise comparisons to a ranking using Borda count approximation.
 * 
 * @param {Object[]} comparisons - Array of comparisons with itemA, itemB, preference
 * @param {string[]} items - Array of all item IDs
 * @returns {string[]} Ranking as array of item IDs
 */
function pairwiseToRanking(comparisons, items) {
  // Count wins and losses for each item (using net score)
  const scores = {};
  items.forEach(item => {
    scores[item] = 0;
  });
  
  comparisons.forEach(comp => {
    const itemA = comp.itemA;
    const itemB = comp.itemB;
    const preference = comp.preference;
    
    // Only count comparisons that have a preference
    if (preference === 'A') {
      scores[itemA] = (scores[itemA] || 0) + 1;
      scores[itemB] = (scores[itemB] || 0) - 1;
    } else if (preference === 'B') {
      scores[itemB] = (scores[itemB] || 0) + 1;
      scores[itemA] = (scores[itemA] || 0) - 1;
    }
    // If preference is 'tie' or missing, no score change
  });
  
  // Sort by score (descending), with secondary sort by name for consistency
  const ranked = [...items].sort((a, b) => {
    const scoreDiff = scores[b] - scores[a];
    if (scoreDiff !== 0) return scoreDiff;
    return a.localeCompare(b); // Stable sort for equal scores
  });
  return ranked;
}

/**
 * Get all permutations of an array
 * @param {Array} arr - Input array
 * @returns {Array[]} Array of all permutations
 */
function* permutations(arr) {
  if (arr.length <= 1) {
    yield arr;
    return;
  }
  
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of permutations(rest)) {
      yield [arr[i], ...perm];
    }
  }
}

/**
 * Exact Kemeny–Young algorithm (brute force for small lists).
 * 
 * @param {Object[]} votes - Array of vote objects, each with comparisons array
 * @param {string[]} items - Array of all item IDs
 * @returns {string[]} Optimal ranking as array of item IDs
 */
function exactKemenyYoung(votes, items) {
  // Convert votes to rankings (handles partial votes)
  const voteRankings = votes
    .map(vote => pairwiseToRanking(vote.comparisons || [], items))
    .filter(ranking => ranking && ranking.length > 0);
  
  // If no valid vote rankings, return items sorted alphabetically
  if (voteRankings.length === 0) {
    return [...items].sort();
  }
  
  // Try all permutations
  let bestRanking = null;
  let bestDistance = Infinity;
  
  for (const perm of permutations(items)) {
    const permList = Array.from(perm);
    const totalDistance = voteRankings.reduce((sum, voteRanking) => 
      sum + kendallTauDistance(permList, voteRanking), 0
    );
    
    if (totalDistance < bestDistance) {
      bestDistance = totalDistance;
      bestRanking = permList;
    }
  }
  
  return bestRanking || [...items].sort();
}

/**
 * Approximate Kemeny–Young algorithm using Borda count and local search.
 * 
 * @param {Object[]} votes - Array of vote objects, each with comparisons array
 * @param {string[]} items - Array of all item IDs
 * @returns {string[]} Approximate optimal ranking as array of item IDs
 */
function approximateKemenyYoung(votes, items) {
  // Start with Borda count ranking (handles partial votes)
  const allComparisons = votes.flatMap(vote => vote.comparisons || []);
  let currentRanking = pairwiseToRanking(allComparisons, items);
  
  // Convert votes to rankings for distance calculation
  const voteRankings = votes
    .map(vote => pairwiseToRanking(vote.comparisons || [], items))
    .filter(ranking => ranking && ranking.length > 0);
  
  // If no valid vote rankings, return items sorted by Borda count
  if (voteRankings.length === 0) {
    return currentRanking;
  }
  
  // Local search: try swapping adjacent items
  let improved = true;
  const maxIterations = 100;
  let iteration = 0;
  
  while (improved && iteration < maxIterations) {
    improved = false;
    iteration++;
    
    const currentDistance = voteRankings.reduce((sum, voteRanking) => 
      sum + kendallTauDistance(currentRanking, voteRanking), 0
    );
    
    // Try swapping adjacent pairs
    for (let i = 0; i < currentRanking.length - 1; i++) {
      const newRanking = [...currentRanking];
      [newRanking[i], newRanking[i + 1]] = [newRanking[i + 1], newRanking[i]];
      
      const newDistance = voteRankings.reduce((sum, voteRanking) => 
        sum + kendallTauDistance(newRanking, voteRanking), 0
      );
      
      if (newDistance < currentDistance) {
        currentRanking = newRanking;
        improved = true;
        break;
      }
    }
  }
  
  return currentRanking;
}

/**
 * Calculate Kemeny–Young ranking, using exact method for small lists,
 * approximation for larger lists.
 * 
 * @param {Object[]} votes - Array of vote objects, each with comparisons array
 * @param {string[]} items - Array of all item IDs
 * @returns {string[]} Optimal ranking as array of item IDs
 */
function calculateRanking(votes, items) {
  if (items.length < 10) {
    return exactKemenyYoung(votes, items);
  } else {
    return approximateKemenyYoung(votes, items);
  }
}

module.exports = { calculateRanking };

