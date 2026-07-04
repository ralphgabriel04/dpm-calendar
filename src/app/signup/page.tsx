"use client";

import { Suspense } from "react";
import { AuthScreen } from "@/features/auth/components";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <AuthScreen mode="signup" />
    </Suspense>
  );
}
