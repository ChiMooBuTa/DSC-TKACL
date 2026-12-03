// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCqsNEg6z9G8weArQCfCK-2nbolWB9YmWw",
  authDomain: "dsc-tkacl.firebaseapp.com",
  projectId: "dsc-tkacl",
  storageBucket: "dsc-tkacl.firebasestorage.app",
  messagingSenderId: "1049610346917",
  appId: "1:1049610346917:web:b7407264b2f970493bc84c",
  measurementId: "G-2GDQ7QP9L0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);