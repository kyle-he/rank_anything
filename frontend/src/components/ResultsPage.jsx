import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db, calculateRanking } from '../firebase';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy, faCheck, faRefresh } from '@fortawesome/free-solid-svg-icons';

function ResultsPage() {
  const { id } = useParams();
  const [list, setList] = useState(null);
  const [ranking, setRanking] = useState(null);
  const [voteCount, setVoteCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      // Load list
      const listRef = doc(db, 'lists', id);
      const listSnap = await getDoc(listRef);

      if (!listSnap.exists()) {
        setError('List not found');
        setLoading(false);
        return;
      }

      setList(listSnap.data());

      // Count votes
      const votesRef = collection(db, 'votes');
      const votesQuery = query(votesRef, where('listId', '==', id));
      const votesSnap = await getDocs(votesQuery);
      setVoteCount(votesSnap.size);

      // Check for cached result
      const resultsRef = doc(db, 'results', id);
      const resultsSnap = await getDoc(resultsRef);

      if (resultsSnap.exists()) {
        const resultsData = resultsSnap.data();
        setRanking(resultsData.ranking);
      }

      setLoading(false);
    } catch (err) {
      setError('Failed to load data: ' + err.message);
      setLoading(false);
    }
  };

  const handleCalculate = async () => {
    setCalculating(true);
    setError('');

    try {
      const result = await calculateRanking({ listId: id });
      setRanking(result.data.ranking);
      // Reload to get updated vote count
      await loadData();
    } catch (err) {
      setError('Failed to calculate ranking: ' + err.message);
    } finally {
      setCalculating(false);
    }
  };

  const handleCopyLink = async () => {
    const link = `${window.location.origin}/vote/${id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  if (loading) {
    return <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-4 sm:pb-6 pt-0 text-center text-body text-black">Loading...</div>;
  }

  if (error && !list) {
    return <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-4 sm:pb-6 pt-0 text-body text-black">{error}</div>;
  }

  if (!list) {
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-4 sm:pb-6 pt-0">
      <div className="mb-6">
        <h2 className="text-header mt-0 text-black mb-0">Results for: {list.name || 'Ranking Results'}</h2>
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <p className="text-body text-black">Total votes: <span className="text-black">{voteCount}</span></p>
          <div className="flex items-center gap-2 flex-wrap">
            {voteCount > 0 && (
              <button
                onClick={handleCalculate}
                disabled={calculating}
                className="flex items-center gap-2 px-4 py-2 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-body border border-black dropshadow btn-hover-blue"
                style={{ backgroundColor: '#194898' }}
              >
                <FontAwesomeIcon icon={faRefresh} />
                {calculating ? 'Calculating...' : 'Recalculate'}
              </button>
            )}
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-2 px-4 py-2.5 text-white text-body border border-black dropshadow btn-hover-teal"
              style={{ backgroundColor: '#007A62' }}
            >
              <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
              {copied ? 'Copied link!' : 'Share List'}
            </button>
          </div>
        </div>
        {!ranking && voteCount > 0 && (
          <div className="bg-white border border-black p-6 dropshadow">
            <p className="text-body mb-4 text-black">No ranking calculated yet.</p>
            <button
              onClick={handleCalculate}
              disabled={calculating}
              className="px-6 py-3 text-body text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow btn-hover-blue"
              style={{ backgroundColor: '#194898' }}
            >
              {calculating ? 'Calculating...' : 'Calculate Ranking'}
            </button>
          </div>
        )}
      </div>

      {list.hideResults ? (
        <div className="bg-gray-100 border border-black p-6 sm:p-8 mb-6 dropshadow">
          <h3 className="text-header mb-4 text-black">Results Hidden</h3>
          <p className="text-body text-black mb-4">
            The creator of this list has chosen to hide the results. They will reveal the final rankings when ready.
          </p>
          <p className="text-body text-black mb-3">
            <strong>Are you the list creator?</strong> Use your private management link (received after creating the list) to view and reveal results.
          </p>
        </div>
      ) : ranking ? (
        <div className="bg-white border border-black p-6 sm:p-8 mb-6 dropshadow">
          <h3 className="text-header mb-6 text-black">Final Ranking</h3>
          <ol className="text-body leading-relaxed space-y-3">
            {ranking.map((item, index) => {
              const colors = [
                '#FFD700', // Gold
                '#C0C0C0', // Silver
                '#CD7F32', // Bronze
              ];
              const bgColor = colors[index] || '#FFFFFF'; // White for positions beyond top 3
              return (
                <li key={item.itemId || index} className="flex items-center gap-3 p-3 bg-white border border-black dropshadow">
                  <span
                    className="flex-shrink-0 w-8 h-8 text-black flex items-center justify-center text-body border border-black"
                    style={{ backgroundColor: bgColor }}
                  >
                    {index + 1}
                  </span>
                  <span className="text-black">{item.itemId}</span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {error && (
        <div className="text-black mt-5 text-body border border-black p-4 dropshadow" style={{ backgroundColor: '#F8B719' }}>
          {error}
        </div>
      )}

      <div className="mt-8 flex gap-3 flex-wrap">
        <Link
          to={`/vote/${id}`}
          className="flex-1 min-w-[140px] px-6 py-3.5 text-white no-underline text-body text-center border border-black dropshadow btn-hover-blue"
          style={{ backgroundColor: '#194898' }}
        >
          Vote
        </Link>
        <Link
          to="/"
          className="flex-1 min-w-[140px] px-6 py-3.5 bg-white text-black no-underline text-body text-center border border-black dropshadow btn-hover-white"
        >
          Create New List
        </Link>
      </div>
    </div>
  );
}

export default ResultsPage;
