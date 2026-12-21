/* ============================================================
   الإعدادات — كل حاجة تتظبط من الملف ده
   ============================================================ */

// اسم النظام — موجود في مكان واحد بس، غيّره هنا وهيتغير في كل الشاشات
export const APP_NAME = "كشكول";
export const APP_TAGLINE = "حضور ومجاميع وفلوس في مكان واحد";

// إعدادات Firebase (مشروع كشكول)
// دي بيانات عامة بتتقرا في المتصفح عادي، والأمان كله في firestore.rules
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCENdxM4Yqcn2lQvRmYk2JQBi0e44Ix1wI",
  authDomain: "kashkoolsystem.firebaseapp.com",
  projectId: "kashkoolsystem",
  storageBucket: "kashkoolsystem.firebasestorage.app",
  messagingSenderId: "1077650804840",
  appId: "1:1077650804840:web:b2c3428819db759dc9abdd",
  measurementId: "G-YGGJYLQLQ8",
};

export const isConfigured = () =>
  !Object.values(FIREBASE_CONFIG).some((v) => String(v).startsWith("PASTE"));
