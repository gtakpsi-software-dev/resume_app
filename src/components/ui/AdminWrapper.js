"use client";

import ProtectedRoute from "@/components/ProtectedRoute";

export default function AdminWrapper({ children }) {
  return <ProtectedRoute role="admin">{children}</ProtectedRoute>;
}
