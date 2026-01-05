import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, setDoc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

function CreateList() {
  const [listName, setListName] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Generate a random 5-character ID
  const generateShortId = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let i = 0; i < 5; i++) {
      id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return id;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Parse items from text (split by newlines or commas)
      const items = itemsText
        .split(/[\n,]/)
        .map(item => item.trim())
        .filter(item => item.length > 0);

      if (items.length < 2) {
        setError('Please provide at least 2 items');
        setLoading(false);
        return;
      }

      // Generate a unique 5-character ID for the list
      let shortId = generateShortId();
      let attempts = 0;
      const maxAttempts = 10;
      
      // Check if ID already exists, regenerate if needed
      while (attempts < maxAttempts) {
        const docRef = doc(db, 'lists', shortId);
        const docSnap = await getDoc(docRef);
        
        if (!docSnap.exists()) {
          break; // ID is unique
        }
        
        shortId = generateShortId();
        attempts++;
      }

      if (attempts >= maxAttempts) {
        setError('Failed to generate unique ID. Please try again.');
        setLoading(false);
        return;
      }

      // Generate a separate management ID
      let managementId = generateShortId();
      attempts = 0;
      
      // Check if management ID already exists in any list, regenerate if needed
      while (attempts < maxAttempts) {
        const listsRef = collection(db, 'lists');
        const managementQuery = query(listsRef, where('managementId', '==', managementId));
        const managementSnap = await getDocs(managementQuery);
        
        if (managementSnap.empty) {
          break; // Management ID is unique
        }
        
        managementId = generateShortId();
        attempts++;
      }

      if (attempts >= maxAttempts) {
        setError('Failed to generate unique management ID. Please try again.');
        setLoading(false);
        return;
      }

      // Create list in Firestore with custom ID
      await setDoc(doc(db, 'lists', shortId), {
        name: listName || 'Untitled List',
        items: items,
        createdAt: new Date(),
        managementId: managementId
      });

      // Navigate to management page using the management ID
      navigate(`/manage/${managementId}`);
    } catch (err) {
      setError('Failed to create list: ' + err.message);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-5 sm:px-6 pb-5 sm:pb-6 pt-0">
      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <label htmlFor="listName" className="block mb-2 text-body text-black">
            List Name <span className="text-gray-600">(optional)</span>
          </label>
          <input
            id="listName"
            type="text"
            value={listName}
            onChange={(e) => setListName(e.target.value)}
            placeholder="e.g., Best Pizza in NYC"
            className="w-full p-3 text-body border border-black focus:outline-none bg-white dropshadow"
          />
        </div>

        <div className="mb-6">
          <label htmlFor="items" className="block mb-2 text-body text-black">
            Items <span className="text-gray-600">(one per line or comma-separated)</span>
          </label>
          <textarea
            id="items"
            value={itemsText}
            onChange={(e) => setItemsText(e.target.value)}
            placeholder="Item 1&#10;Item 2&#10;Item 3"
            rows={10}
            className="w-full p-3 text-body border border-black focus:outline-none resize-y bg-white dropshadow"
            required
          />
        </div>

        {error && (
          <div className="text-black mb-5 text-body border border-black p-4 dropshadow" style={{ backgroundColor: '#F8B719' }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 px-6 text-body text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-black dropshadow btn-hover-blue"
          style={{ backgroundColor: '#194898' }}
        >
          {loading ? 'Creating...' : 'Create List'}
        </button>
      </form>
    </div>
  );
}

export default CreateList;
