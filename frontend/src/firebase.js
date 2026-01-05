import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';

// Firebase configuration
// For emulator, we can use dummy values
const firebaseConfig = {
  apiKey: "demo-api-key",
  authDomain: "rankanything-67777.firebaseapp.com",
  projectId: "rankanything-67777",
  storageBucket: "rankanything-67777.appspot.com",
  messagingSenderId: "470957357112",
  appId: "demo-app-id"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Functions
export const functions = getFunctions(app);

// Connect to emulators in development
if (import.meta.env.DEV) {
  // Use a flag to prevent multiple connection attempts
  if (!window.__firebaseEmulatorsConnected) {
    try {
      connectFirestoreEmulator(db, 'localhost', 8080);
      connectFunctionsEmulator(functions, 'localhost', 5001);
      window.__firebaseEmulatorsConnected = true;
      console.log('Connected to Firebase emulators');
    } catch (error) {
      // Already connected or connection failed
      console.log('Emulator connection:', error.message);
    }
  }
}

// Export callable function
export const calculateRanking = httpsCallable(functions, 'calculateRanking');

export default app;

