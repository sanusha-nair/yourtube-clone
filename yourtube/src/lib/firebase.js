// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDQlTEZGPUxg8GeT-TJmlpGCY1_isIATtA",
  authDomain: "yourtube-7538f.firebaseapp.com",
  projectId: "yourtube-7538f",
  storageBucket: "yourtube-7538f.firebasestorage.app",
  messagingSenderId: "440128155366",
  appId: "1:440128155366:web:e4e9d7016c4925ff4fd527",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
export { auth, provider };
