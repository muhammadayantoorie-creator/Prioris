import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
  updateProfile
} from 'firebase/auth';
import { 
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection, 
  doc, 
  setDoc, 
  getDoc,
  getDocFromServer,
  query,
  where,
  orderBy,
  getDocs
} from 'firebase/firestore';

// Read config from injected firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyAIwhPYsO1FN5iNdv-FdIOpAi9Fm1plrMI",
  authDomain: "mythic-compass-c40ks.firebaseapp.com",
  projectId: "mythic-compass-c40ks",
  storageBucket: "mythic-compass-c40ks.firebasestorage.app",
  messagingSenderId: "472984516960",
  appId: "1:472984516960:web:a54a5d10a7a51b64d14605"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Initialize Firestore with local cache persistence for offline resilience
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
}, 'ai-studio-5e2c57bc-112a-40d6-a74e-7fefb4e7d55d');

// Test connection on startup as requested by Firebase Integration Skill
export async function testConnection(): Promise<boolean> {
  try {
    // Attempt to fetch test document directly from server to verify connection
    await getDocFromServer(doc(db, 'app_config', 'general'));
    console.log('[FIREBASE] Connection test passed.');
    return true;
  } catch (error) {
    console.warn('[FIREBASE] Connection test warning:', error);
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration or internet connection.");
    }
    return false;
  }
}

// Trigger connection test on load (quietly)
testConnection().catch(err => console.debug('Initial connection test resolved:', err));

// Helper to listen for network online/offline changes
export function onNetworkStateChange(callback: (online: boolean) => void): () => void {
  const handleOnline = () => callback(true);
  const handleOffline = () => callback(false);
  
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  
  // Call immediately with current state
  callback(navigator.onLine);
  
  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}

export { 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  collection,
  doc,
  setDoc,
  getDoc,
  query,
  where,
  orderBy,
  getDocs
};
export type { User };
