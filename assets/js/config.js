/* ============================================================
   الإعدادات — كل حاجة تتظبط من الملف ده
   ============================================================ */

// اسم النظام — موجود في مكان واحد بس، غيّره هنا وهيتغير في كل الشاشات
export const APP_NAME = "كشكول";
export const APP_TAGLINE = "حضور ومجاميع وفلوس في مكان واحد";

// إعدادات Firebase (تطلع من مشروع Firebase: Project settings ← Your apps ← Web)
// لحد ما تتظبط، النظام بيشتغل بنسخة تجريبية فيها بيانات وهمية عشان تشوف الشكل.
export const FIREBASE_CONFIG = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT.firebaseapp.com",
  projectId: "PASTE_PROJECT",
  storageBucket: "PASTE_PROJECT.appspot.com",
  messagingSenderId: "PASTE_SENDER_ID",
  appId: "PASTE_APP_ID",
};

export const isConfigured = () =>
  !Object.values(FIREBASE_CONFIG).some((v) => String(v).startsWith("PASTE"));
