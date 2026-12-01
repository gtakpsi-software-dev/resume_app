"use client";

import Dashboard from "@/components/home/Dashboard";
import { useAuth } from "@/lib/AuthContext";

export default function HomeGate({ children }) {
  const { isSignedIn, isLoading } = useAuth();

  if (isLoading) return <div className="flex-1 bg-navy-deep" />;
  if (isSignedIn) return <Dashboard />;
  return children;
}
