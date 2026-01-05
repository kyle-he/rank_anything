import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs, deleteDoc, updateDoc } from 'firebase/firestore';
import { db, calculateRanking } from '../firebase';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCopy, faCheck, faTrash, faCog, faX, faRefresh, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';

function ManagePage() {
  const { id } = useParams(); // This is now the managementId
  const [list, setList] = useState(null);
  const [listId, setListId] = useState(null); // Store the actual list document ID
  const [ranking, setRanking] = useState(null);
  const [voteCount, setVoteCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedResults, setCopiedResults] = useState(false);
  const [copiedManage, setCopiedManage] = useState(false);
  const [showManageVotes, setShowManageVotes] = useState(false);
  const [votes, setVotes] = useState([]);
  const [loadingVotes, setLoadingVotes] = useState(false);
  const [deletingVoteId, setDeletingVoteId] = useState(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      // Query list by managementId
      const listsRef = collection(db, 'lists');
      const managementQuery = query(listsRef, where('managementId', '==', id));
      const managementSnap = await getDocs(managementQuery);

      if (managementSnap.empty) {
        setError('List not found');
        setLoading(false);
        return;
      }

      // Get the first matching list (should be unique)
      const listDoc = managementSnap.docs[0];
      const actualListId = listDoc.id;
      setListId(actualListId);
      setList(listDoc.data());

      // Count votes using the actual listId
      const votesRef = collection(db, 'votes');
      const votesQuery = query(votesRef, where('listId', '==', actualListId));
      const votesSnap = await getDocs(votesQuery);
      setVoteCount(votesSnap.size);

      // Check for cached result using the actual listId
      const resultsRef = doc(db, 'results', actualListId);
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
      const result = await calculateRanking({ listId: listId });
      setRanking(result.data.ranking);
      // Reload to get updated vote count
      await loadData();
    } catch (err) {
      setError('Failed to calculate ranking: ' + err.message);
    } finally {
      setCalculating(false);
    }
  };

  const handleToggleVisibility = async () => {
    setTogglingVisibility(true);
    setError('');

    try {
      const listRef = doc(db, 'lists', listId);
      const newHideResults = !list.hideResults;
      await updateDoc(listRef, {
        hideResults: newHideResults
      });

      setList({ ...list, hideResults: newHideResults });
    } catch (err) {
      setError('Failed to update visibility: ' + err.message);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const loadVotes = async () => {
    setLoadingVotes(true);
    try {
      const votesRef = collection(db, 'votes');
      const votesQuery = query(votesRef, where('listId', '==', listId));
      const votesSnap = await getDocs(votesQuery);
      const votesData = [];
      votesSnap.forEach((doc) => {
        votesData.push({
          id: doc.id,
          ...doc.data()
        });
      });
      // Sort by creation date, newest first
      votesData.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
      setVotes(votesData);
    } catch (err) {
      setError('Failed to load votes: ' + err.message);
    } finally {
      setLoadingVotes(false);
    }
  };

  const handleDeleteVote = async (voteId) => {
    if (!confirm('Are you sure you want to delete this vote?')) {
      return;
    }

    setDeletingVoteId(voteId);
    try {
      await deleteDoc(doc(db, 'votes', voteId));
      // Remove from local state
      const updatedVotes = votes.filter(v => v.id !== voteId);
      setVotes(updatedVotes);
      const newVoteCount = updatedVotes.length;
      setVoteCount(newVoteCount);
      // Recalculate ranking if one exists and there are still votes
      if (ranking && newVoteCount > 0) {
        await handleCalculate();
      } else if (newVoteCount === 0) {
        // No votes left, clear ranking
        setRanking(null);
      }
      // Reload data to ensure sync
      await loadData();
    } catch (err) {
      setError('Failed to delete vote: ' + err.message);
    } finally {
      setDeletingVoteId(null);
    }
  };

  const handleOpenManageVotes = () => {
    setShowManageVotes(true);
    loadVotes();
  };

  const handleCopyVoteLink = async () => {
    const link = `${window.location.origin}/vote/${listId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleCopyResultsLink = async () => {
    const link = `${window.location.origin}/results/${listId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedResults(true);
      setTimeout(() => setCopiedResults(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleCopyManageLink = async () => {
    const link = `${window.location.origin}/manage/${id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedManage(true);
      setTimeout(() => setCopiedManage(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  if (loading) {
    return <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-4 sm:pb-6 pt-0 text-center text-body text-black">Loading...</div>;
  }

  if (error && !list) {
    return <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-4 sm:pb-6 pt-0 text-body text-black">{error}</div>;
  }

  if (!list) {
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-4 sm:pb-6 pt-0">
      {/* Header */}
      <div className="bg-white border border-black p-4 sm:p-5 mb-6 dropshadow">
        <h3 className="text-header text-black mb-2">Managing: {list.name || 'Ranking List'}</h3>
        <p className="text-body text-black mb-4">
          Use this page to share links, manage votes, and control how results are shown for this list.
        </p>
        <div className="mt-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
              <div className="sm:w-32 text-body text-black font-semibold">
                Voting link
              </div>
              <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
                <input
                  type="text"
                  value={listId ? `${window.location.origin}/vote/${listId}` : ''}
                  readOnly
                  className="flex-1 p-2 text-body border border-black bg-white"
                />
                <button
                  onClick={handleCopyVoteLink}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-white text-body border border-black dropshadow whitespace-nowrap"
                  style={{ backgroundColor: '#007A62' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#005a4f'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#007A62'}
                >
                  <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
              <div className="sm:w-32 text-body text-black font-semibold">
                Results link
              </div>
              <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
                <input
                  type="text"
                  value={listId ? `${window.location.origin}/results/${listId}` : ''}
                  readOnly
                  className="flex-1 p-2 text-body border border-black bg-white"
                />
                <button
                  onClick={handleCopyResultsLink}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-white text-body border border-black dropshadow whitespace-nowrap"
                  style={{ backgroundColor: '#007A62' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#005a4f'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#007A62'}
                >
                  <FontAwesomeIcon icon={copiedResults ? faCheck : faCopy} />
                  {copiedResults ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
              <div className="sm:w-32 text-body text-black font-semibold">
                Manage link
              </div>
              <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2">
                <input
                  type="text"
                  value={`${window.location.origin}/manage/${id}`}
                  readOnly
                  className="flex-1 p-2 text-body border border-black bg-white"
                />
                <button
                  onClick={handleCopyManageLink}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-white text-body border border-black dropshadow whitespace-nowrap"
                  style={{ backgroundColor: '#007A62' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#005a4f'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#007A62'}
                >
                  <FontAwesomeIcon icon={copiedManage ? faCheck : faCopy} />
                  {copiedManage ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
      </div>

      {/* Results Visibility */}
      <div className="bg-white border border-black p-4 sm:p-5 mb-6 dropshadow">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 flex gap-2 sm:gap-3 items-center">
            <FontAwesomeIcon icon={list.hideResults ? faEyeSlash : faEye} className="text-black flex-shrink-0 pr-[5px]" style={{ fontSize: '1.5rem' }} />
            <div className="min-w-0">
              <h3 className="text-header text-black mb-1 sm:mb-2">Results Visibility</h3>
              <p className="text-body text-black">
                {list.hideResults
                  ? 'Results are hidden to users'
                  : 'Results are visible to users'}
              </p>
            </div>
          </div>
          <button
            onClick={handleToggleVisibility}
            disabled={togglingVisibility}
            className="w-full sm:w-auto px-4 sm:px-5 py-2.5 sm:py-3 text-body text-white disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow"
            style={{ backgroundColor: list.hideResults ? '#668D3C' : '#C22032' }}
            onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = list.hideResults ? '#55782f' : '#9a1a26')}
            onMouseLeave={(e) => e.target.style.backgroundColor = list.hideResults ? '#668D3C' : '#C22032'}
          >
            {togglingVisibility ? 'Updating...' : (list.hideResults ? 'Show Results' : 'Hide Results')}
          </button>
        </div>
      </div>

      {/* Stats and Actions */}
      <div className="bg-white border border-black p-4 sm:p-5 mb-6 dropshadow">
        <h3 className="text-header text-black mb-4">Manage Votes</h3>
        <div>
          <div className="flex items-center mb-4">
            <div className="text-body text-black mr-2">Votes received:</div>
            <div className="text-body text-black font-semibold">{voteCount}</div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex flex-col gap-3">
            {voteCount > 0 && !ranking && (
              <button
                onClick={handleCalculate}
                disabled={calculating}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-white text-body cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow"
                style={{ backgroundColor: '#194898' }}
                onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#153d7a')}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#194898'}
              >
                <FontAwesomeIcon icon={faRefresh} />
                {calculating ? 'Calculating...' : 'Calculate Ranking'}
              </button>
            )}
            {voteCount > 0 && ranking && (
              <button
                onClick={handleCalculate}
                disabled={calculating}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-white text-body cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow"
                style={{ backgroundColor: '#194898' }}
                onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#153d7a')}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#194898'}
              >
                <FontAwesomeIcon icon={faRefresh} />
                {calculating ? 'Recalculating...' : 'Recalculate Ranking'}
              </button>
            )}
            {voteCount > 0 && (
              <button
                onClick={handleOpenManageVotes}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-white text-body border border-black dropshadow"
                style={{ backgroundColor: '#613393' }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#4d2875'}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#613393'}
              >
                <FontAwesomeIcon icon={faCog} />
                Manage Votes
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Current Ranking */}
      {ranking && (
        <div className="bg-white border border-black p-6 sm:p-8 mb-6 dropshadow">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <h3 className="text-header text-black">Current Ranking</h3>
            {list.hideResults && (
              <span className="px-3 py-1 bg-gray-100 text-black text-body border border-black">
                🔒 Hidden from voters
              </span>
            )}
          </div>
          <ol className="text-body leading-relaxed space-y-3">
            {ranking.map((item, index) => {
              const colors = ['#668D3C', '#007A62', '#194898', '#613393', '#A42067', '#C22032', '#BC4C27', '#F8B719'];
              const bgColor = colors[index % colors.length];
              return (
                <li key={item.itemId || index} className="flex items-center gap-3 p-3 bg-white border border-black dropshadow">
                  <span className="flex-shrink-0 w-8 h-8 text-white flex items-center justify-center text-body border border-black" style={{ backgroundColor: bgColor }}>
                    {index + 1}
                  </span>
                  <span className="text-black">{item.itemId}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {error && (
        <div className="text-black mt-5 text-body border border-black p-4 dropshadow" style={{ backgroundColor: '#F8B719' }}>
          {error}
        </div>
      )}

      {/* Manage Votes Modal */}
      {showManageVotes && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowManageVotes(false)}>
          <div className="bg-white max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-black dropshadow" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-black">
              <h3 className="text-header text-black">Manage Votes</h3>
              <button
                onClick={() => setShowManageVotes(false)}
                className="w-10 h-10 flex items-center justify-center bg-white btn-hover-white border border-black"
              >
                <FontAwesomeIcon icon={faX} className="text-black" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-6">
              {loadingVotes ? (
                <div className="text-center py-8 text-body text-black">Loading votes...</div>
              ) : votes.length === 0 ? (
                <div className="text-center py-8 text-body text-black">No votes found.</div>
              ) : (
                <div className="space-y-3">
                  {votes.map((vote) => (
                    <div
                      key={vote.id}
                      className="bg-white border border-black p-4 flex items-center justify-between gap-4 dropshadow"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-header text-black mb-1">{vote.voterName || 'Anonymous'}</div>
                        {vote.createdAt && (
                          <div className="text-body text-black mt-1">
                            {vote.createdAt.toDate ? vote.createdAt.toDate().toLocaleString() : 'Unknown date'}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteVote(vote.id)}
                        disabled={deletingVoteId === vote.id}
                        className="px-4 py-2 text-white text-body disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-black dropshadow"
                        style={{ backgroundColor: '#C22032' }}
                        onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#9a1a26')}
                        onMouseLeave={(e) => e.target.style.backgroundColor = '#C22032'}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                        <span>{deletingVoteId === vote.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 flex gap-3 flex-wrap">
        <Link
          to={listId ? `/vote/${listId}` : '#'}
          className="flex-1 min-w-[140px] px-6 py-3.5 text-white no-underline text-body text-center border border-black dropshadow"
          style={{ backgroundColor: '#194898' }}
        >
          Vote
        </Link>
        <Link
          to={listId ? `/results/${listId}` : '#'}
          className="flex-1 min-w-[140px] px-6 py-3.5 bg-white text-black no-underline text-body text-center border border-black dropshadow"
        >
          Results
        </Link>
        <Link
          to="/"
          className="flex-1 min-w-[140px] px-6 py-3.5 bg-white text-black no-underline text-body text-center border border-black dropshadow"
        >
          New List
        </Link>
      </div>
    </div>
  );
}

export default ManagePage;

