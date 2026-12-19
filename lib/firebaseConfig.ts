/**
 * True under `npm run dev:studio`: the app talks to the Firebase Emulator on this computer, never
 * to the live project. The emulator uses a "demo-" project id, which Firebase never connects to a
 * real database, so a mistake here can't write live data.
 */
export const USE_EMULATOR = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "1";

// The web config is public by design; Firestore rules protect the data.
export const firebaseConfig = {
  apiKey: "AIzaSyAVZbIfp7py0rtUwDrif7zIoTKV7BSwL7Y",
  authDomain: "weatblog.firebaseapp.com",
  projectId: USE_EMULATOR ? "demo-weatblog" : "weatblog",
  storageBucket: "weatblog.firebasestorage.app",
  messagingSenderId: "985121480009",
  appId: "1:985121480009:web:3f696e26483342a6c14e98",
};
