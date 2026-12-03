export const firebaseConfig = {
  apiKey: "AIzaSyCqsNEg6z9G8weArQCfCK-2nbolWB9YmWw",
  authDomain: "dsc-tkacl.firebaseapp.com",
  projectId: "dsc-tkacl",
  storageBucket: "dsc-tkacl.firebasestorage.app",
  messagingSenderId: "1049610346917",
  appId: "1:1049610346917:web:b7407264b2f970493bc84c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);