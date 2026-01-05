import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUndo, faForward, faCopy, faCheck, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import confetti from 'canvas-confetti';

function VotePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [voterName, setVoterName] = useState('');
  const [nameEntered, setNameEntered] = useState(false);
  const [comparisons, setComparisons] = useState([]);
  const [currentPairIndex, setCurrentPairIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadList();
  }, [id]);

  const loadList = async () => {
    try {
      const listRef = doc(db, 'lists', id);
      const listSnap = await getDoc(listRef);

      if (!listSnap.exists()) {
        setError('List not found');
        setLoading(false);
        return;
      }

      const listData = listSnap.data();
      setList(listData);

      // Generate all pairwise comparisons
      const items = listData.items || [];
      const pairs = [];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          pairs.push({ itemA: items[i], itemB: items[j] });
        }
      }
      setComparisons(pairs);
      setLoading(false);
    } catch (err) {
      setError('Failed to load list: ' + err.message);
      setLoading(false);
    }
  };

  const handlePreference = (preference) => {
    const newComparisons = [...comparisons];
    newComparisons[currentPairIndex].preference = preference;
    setComparisons(newComparisons);

    if (currentPairIndex < comparisons.length - 1) {
      setCurrentPairIndex(currentPairIndex + 1);
    }
  };

  const handleUndo = () => {
    if (currentPairIndex > 0) {
      // Clear the preference of the current comparison
      const newComparisons = [...comparisons];
      newComparisons[currentPairIndex].preference = undefined;
      setComparisons(newComparisons);
      // Move back one index
      setCurrentPairIndex(currentPairIndex - 1);
    }
  };

  const handleSkip = () => {
    // Clear the preference of the current comparison (if any)
    const newComparisons = [...comparisons];
    newComparisons[currentPairIndex].preference = undefined;
    setComparisons(newComparisons);
    // Move forward one index
    if (currentPairIndex < comparisons.length - 1) {
      setCurrentPairIndex(currentPairIndex + 1);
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

  const handleNameSubmit = (e) => {
    e?.preventDefault();
    if (!voterName.trim()) {
      setError('Please enter your name');
      return;
    }
    setError('');
    setNameEntered(true);
  };

  const triggerConfetti = () => {
    const duration = 3000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };

    const randomInRange = (min, max) => Math.random() * (max - min) + min;

    const interval = setInterval(() => {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        return clearInterval(interval);
      }

      const particleCount = 50 * (timeLeft / duration);

      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
      });
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
      });
    }, 250);
  };

  const handleSubmit = async () => {
    if (!voterName.trim()) {
      setError('Please enter your name');
      return;
    }

    // Filter out skipped comparisons (those without a preference)
    const completedComparisons = comparisons.filter(c => c.preference);
    
    if (completedComparisons.length === 0) {
      setError('Please complete at least one comparison');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      await addDoc(collection(db, 'votes'), {
        listId: id,
        voterName: voterName.trim(),
        comparisons: completedComparisons.map(c => ({
          itemA: c.itemA,
          itemB: c.itemB,
          preference: c.preference
        })),
        createdAt: new Date()
      });

      // Trigger confetti celebration!
      triggerConfetti();

      // Wait a moment for the confetti to start before navigating
      setTimeout(() => {
        navigate(`/results/${id}`);
      }, 800);
    } catch (err) {
      setError('Failed to submit vote: ' + err.message);
      setSubmitting(false);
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

  const currentPair = comparisons[currentPairIndex];
  const progress = ((currentPairIndex + 1) / comparisons.length) * 100;
  const completedCount = comparisons.filter(c => c.preference).length;
  const allDone = currentPairIndex === comparisons.length - 1;

  // Name entry step
  if (!nameEntered) {
    return (
      <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-4 sm:pb-6 pt-0">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h2 className="text-header mt-0 text-black">Ranking: {list.name || 'Ranking List'}</h2>
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-2 px-4 py-2 text-white text-body border border-black dropshadow btn-hover-teal"
            style={{ backgroundColor: '#007A62' }}
          >
            <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
            {copied ? 'Copied link!' : 'Share List'}
          </button>
        </div>

        <div className="bg-white border border-black p-8 sm:p-12 text-center dropshadow">
          <h3 className="text-header mb-6 text-black">Let's get started!</h3>
          <p className="text-body text-black mb-8">Enter your name to begin voting</p>
          
          <form onSubmit={handleNameSubmit} className="max-w-md mx-auto">
            <div className="mb-6">
              <label htmlFor="voterName" className="block mb-3 text-body text-black text-left">
                Your Name
              </label>
              <input
                id="voterName"
                type="text"
                value={voterName}
                onChange={(e) => {
                  setVoterName(e.target.value);
                  setError('');
                }}
                placeholder="Enter your name"
                className="w-full p-4 text-body border border-black focus:outline-none bg-white dropshadow"
                autoFocus
              />
            </div>

            {error && (
              <div className="mb-6 text-black text-body border border-black p-3 dropshadow" style={{ backgroundColor: '#F8B719' }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-4 px-6 text-body text-white border border-black dropshadow flex items-center justify-center gap-2 btn-hover-olive"
              style={{ backgroundColor: '#668D3C' }}
            >
              Start Voting
              <FontAwesomeIcon icon={faArrowRight} />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Voting step
  return (
    <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-4 sm:pb-6 pt-0">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex-1">
          <h2 className="text-header mt-0 text-black">Ranking: {list.name || 'Ranking List'}</h2>
        </div>
        <button
          onClick={handleCopyLink}
          className="flex items-center gap-2 px-4 py-2 text-white text-body border border-black dropshadow btn-hover-teal"
          style={{ backgroundColor: '#007A62' }}
        >
          <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
          {copied ? 'Copied link!' : 'Share List'}
        </button>
      </div>

      <div className="mb-6">
        <div className="mb-3 text-body text-black">
          Progress: {currentPairIndex + 1} of {comparisons.length}
        </div>
        <div className="w-full h-3 bg-gray-100 border border-black">
          <div 
            className="h-full"
            style={{ width: `${progress}%`, backgroundColor: '#007A62' }}
          />
        </div>
      </div>

      {currentPair && (
        <div className="bg-white border border-black p-6 sm:p-10 mb-6 text-center dropshadow">
          <h3 className="mt-0 text-header mb-6 text-black">Which do you prefer?</h3>
          <div className="flex gap-4 sm:gap-6 justify-center flex-wrap mb-6 sm:mb-8">
            <button
              onClick={() => handlePreference('A')}
              disabled={submitting}
              className="flex-1 min-w-[140px] sm:min-w-[220px] py-5 px-6 sm:px-12 text-body text-white break-words disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow"
              style={{ 
                backgroundColor: currentPair.preference === 'A' ? '#2a2a2a' : '#a0a0a0'
              }}
              onMouseEnter={(e) => !e.target.disabled && currentPair.preference !== 'A' && (e.target.style.backgroundColor = '#2a2a2a')}
              onMouseLeave={(e) => e.target.style.backgroundColor = currentPair.preference === 'A' ? '#2a2a2a' : '#a0a0a0'}
            >
              {currentPair.itemA}
            </button>
            <button
              onClick={() => handlePreference('B')}
              disabled={submitting}
              className="flex-1 min-w-[140px] sm:min-w-[220px] py-5 px-6 sm:px-12 text-body text-white break-words disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow"
              style={{ 
                backgroundColor: currentPair.preference === 'B' ? '#2a2a2a' : '#a0a0a0'
              }}
              onMouseEnter={(e) => !e.target.disabled && currentPair.preference !== 'B' && (e.target.style.backgroundColor = '#2a2a2a')}
              onMouseLeave={(e) => e.target.style.backgroundColor = currentPair.preference === 'B' ? '#2a2a2a' : '#a0a0a0'}
            >
              {currentPair.itemB}
            </button>
          </div>

          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4">
            <button
              onClick={handleUndo}
              disabled={submitting || currentPairIndex === 0}
              className="w-full sm:w-auto sm:flex-1 sm:max-w-[200px] px-5 py-3 text-body bg-white text-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed btn-hover-white border border-black dropshadow"
            >
              <FontAwesomeIcon icon={faUndo} />
              <span>Undo</span>
            </button>
            
            <button
              onClick={() => handlePreference('tie')}
              disabled={submitting}
              className={`w-full sm:w-auto sm:flex-[1.5] sm:max-w-[280px] px-5 py-3 text-body whitespace-nowrap disabled:cursor-not-allowed border border-black dropshadow ${
                currentPair.preference === 'tie' 
                  ? 'bg-gray-200 text-black btn-hover-gray-light' 
                  : 'bg-white text-black btn-hover-white'
              }`}
            >
              Too Tough
            </button>
            
            <button
              onClick={handleSkip}
              disabled={submitting || currentPairIndex === comparisons.length - 1}
              className="w-full sm:w-auto sm:flex-1 sm:max-w-[200px] px-5 py-3 text-body bg-white text-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed btn-hover-white border border-black dropshadow"
            >
              <span>Skip</span>
              <FontAwesomeIcon icon={faForward} />
            </button>
          </div>
        </div>
      )}

      {allDone && (
        <>
          {completedCount === 0 && !submitting && (
            <div className="border border-black p-4 mb-5 text-body text-black dropshadow" style={{ backgroundColor: '#F8B719' }}>
              <p className="m-0">Please complete at least one comparison to submit your vote.</p>
            </div>
          )}
          <button
            onClick={handleSubmit}
            disabled={submitting || completedCount === 0}
            className="w-full py-4 px-6 text-body text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed border border-black dropshadow btn-hover-blue"
            style={{ backgroundColor: '#194898' }}
          >
            {submitting ? 'Submitting...' : 'Submit Vote'}
          </button>
        </>
      )}

      {error && (
        <div className="text-black mt-5 text-body border border-black p-4 dropshadow" style={{ backgroundColor: '#F8B719' }}>
          {error}
        </div>
      )}
    </div>
  );
}

export default VotePage;
