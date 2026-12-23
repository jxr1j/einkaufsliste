import type { FirebaseOptions } from 'firebase/app';

// Aus der Firebase-Konsole: Projekteinstellungen → Allgemein → Meine Apps.
// Diese Werte sind öffentlich; den Schutz übernehmen die Security Rules (firestore.rules).
export const firebaseConfig: FirebaseOptions = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};
