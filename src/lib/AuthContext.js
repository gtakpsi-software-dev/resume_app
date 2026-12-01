'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI, featuresAPI } from './api';
import { setAdminSession } from './adminSession';

const RANK = { pledge: 1, brother: 2, admin: 3 };

export const hasRole = (user, minimum) => (RANK[user?.role] || 0) >= RANK[minimum];

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

const failure = (error, fallback) => new Error(error.response?.data?.message || fallback);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [features, setFeatures] = useState({});

  const startSession = useCallback((next, token) => {
    if (token) localStorage.setItem('token', token);
    if (!next) localStorage.removeItem('token');
    setAdminSession(next?.role === 'admin');
    setUser(next);
  }, []);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      startSession(null);
      return;
    }
    try {
      const { data } = await authAPI.getCurrentUser();
      startSession(data.data);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 404) startSession(null);
    }
  }, [startSession]);

  const userId = user?.id;
  const userRole = user?.role;

  const refreshFeatures = useCallback(async () => {
    try {
      const { data } = await featuresAPI.get();
      setFeatures(data.data.features || {});
      return data.data;
    } catch {
      setFeatures({});
      return null;
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setFeatures({});
      return;
    }
    refreshFeatures();
  }, [userId, userRole, refreshFeatures]);

  useEffect(() => {
    refresh().finally(() => setIsLoading(false));
    const onFocus = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [refresh]);

  const signIn = async (email, password) => {
    try {
      const { data } = await authAPI.login(email, password);
      startSession(data.data.user, data.data.token);
      return data.data.user;
    } catch (error) {
      throw failure(error, 'Sign in failed. Try again.');
    }
  };

  const finishWithCode = (request, fallback) => async (details) => {
    try {
      const { data } = await request(details);
      startSession(data.data.user, data.data.token);
      return data.data.user;
    } catch (error) {
      throw failure(error, fallback);
    }
  };

  const signUp = finishWithCode(authAPI.finishSignup, 'Registration failed. Try again.');
  const resetPassword = finishWithCode(authAPI.finishReset, "Couldn't reset your password. Try again.");

  const signOut = () => {
    const token = localStorage.getItem('token');
    if (token) authAPI.logout(token).catch(() => {});
    startSession(null);
  };

  const setPhotoUrl = useCallback((photoUrl) => setUser((current) => current && { ...current, photoUrl }), []);

  const value = {
    user,
    isLoading,
    isSignedIn: Boolean(user),
    isBrother: hasRole(user, 'brother'),
    isAdmin: hasRole(user, 'admin'),
    isOwner: Boolean(user?.isOwner),
    features,
    hasFeature: (key) => Boolean(features[key]),
    refreshFeatures,
    canEditAlumni: Boolean(user?.canEditAlumni),
    canPledgeEd: Boolean(user?.canPledgeEd ?? (user?.role === 'admin' || user?.pledgeEd)),
    signIn,
    signUp,
    resetPassword,
    signOut,
    setPhotoUrl,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
