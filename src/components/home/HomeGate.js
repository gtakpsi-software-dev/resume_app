"use client";

import SearchLanding from "@/components/search/SearchLanding";
import { useAuth } from "@/lib/AuthContext";

export default function HomeGate({ children }) {
  const { isSignedIn, isLoading } = useAuth();

  if (isLoading) return <div className="flex-1 bg-ink" />;
  if (isSignedIn) return <SearchLanding />;
  return children;
}
