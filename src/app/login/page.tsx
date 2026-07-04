"use client";

import { Suspense } from "react";
import { AuthScreen } from "@/features/auth/components";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <AuthScreen mode="login" />
    </Suspense>
  );
}
