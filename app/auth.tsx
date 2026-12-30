"use client";
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
export const auth =
  typeof window !== "undefined" && Object.values(config).every(Boolean)
    ? getAuth(getApps()[0] ?? initializeApp(config))
    : null;
