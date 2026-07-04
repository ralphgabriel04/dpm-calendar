"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getProviders, signIn } from "next-auth/react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import {
  Calendar,
  CheckSquare,
  Target,
  BarChart3,
  Github,
  Loader2,
  Building2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Input";

/**
 * Shared login/signup screen (Wave 7.1/7.2).
 *
 * Both routes render this with a `mode`; the only differences are copy framing.
 * Providers are discovered at runtime via `getProviders()` so ONLY the ones the
 * server actually configured appear. The email/credentials block renders only
 * when the `credentials` provider exists (dev/no-OAuth) — and in signup mode it
 * is clearly labelled as the demo flow, never a real email/password creation
 * (there is no password field on `User`). No mock, no fabricated providers.
 */
type Mode = "login" | "signup";

const OAUTH_META: Record<string, { name: string; icon: React.ReactNode }> = {
  google: {
    name: "Google",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
    ),
  },
  "microsoft-entra-id": {
    name: "Microsoft",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24">
        <path fill="#F25022" d="M1 1h10v10H1z" />
        <path fill="#00A4EF" d="M1 13h10v10H1z" />
        <path fill="#7FBA00" d="M13 1h10v10H13z" />
        <path fill="#FFB900" d="M13 13h10v10H13z" />
      </svg>
    ),
  },
  github: { name: "GitHub", icon: <Github className="h-5 w-5" /> },
  apple: {
    name: "Apple",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
      </svg>
    ),
  },
};

const OAUTH_ORDER = ["google", "microsoft-entra-id", "github", "apple"];

export function AuthScreen({ mode }: { mode: Mode }) {
  const t = useTranslations("auth.login");
  const tSignup = useTranslations("auth.signup");
  const tErr = useTranslations("auth.errors");
  const searchParams = useSearchParams();
  const { resolvedTheme } = useTheme();

  const [providerIds, setProviderIds] = useState<string[] | null>(null);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  const isSignup = mode === "signup";
  const logoSrc = resolvedTheme === "dark" ? "/logo-dark.png" : "/logo.png";
  const callbackUrl = searchParams.get("callbackUrl") || "/calendar";
  const errorCode = searchParams.get("error");
  const errorMessage = errorCode
    ? tErr.has(errorCode)
      ? tErr(errorCode)
      : tErr("default")
    : null;

  useEffect(() => {
    getProviders()
      .then((p) => setProviderIds(p ? Object.keys(p) : []))
      .catch(() => setProviderIds([]));
  }, []);

  const oauthProviders = (providerIds ?? []).filter((id) =>
    OAUTH_ORDER.includes(id)
  );
  const hasSso = (providerIds ?? []).includes("sso");
  const hasCredentials = (providerIds ?? []).includes("credentials");
  const anyProvider = oauthProviders.length > 0 || hasSso || hasCredentials;

  const handleOAuthSignIn = async (provider: string) => {
    setLoadingProvider(provider);
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      setLoadingProvider(null);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    try {
      await signIn("credentials", { email, callbackUrl });
    } catch {
      setIsLoading(false);
    }
  };

  const busy = isLoading || loadingProvider !== null;
  const oauthLabel = (name: string) =>
    isSignup ? tSignup("createWith", { provider: name }) : t("continueWith", { provider: name });

  const legalLinks = (
    <>
      <Link href="/terms" className="text-primary hover:underline">
        {t("terms")}
      </Link>{" "}
      {t("and")}{" "}
      <Link href="/privacy" className="text-primary hover:underline">
        {t("privacy")}
      </Link>
    </>
  );

  return (
    <div className="flex min-h-screen">
      {/* Left: form */}
      <div className="flex w-full flex-col items-center justify-center px-4 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-8 flex items-center gap-3 transition-opacity hover:opacity-80"
          >
            <Image
              src={logoSrc}
              alt="DPM Calendar"
              width={56}
              height={56}
              className="h-12 w-12 sm:h-14 sm:w-14"
              priority
            />
            <span className="text-xl font-bold sm:text-2xl">DPM Calendar</span>
          </Link>

          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight">
              {isSignup ? tSignup("title") : t("welcome")}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {isSignup ? tSignup("subtitle") : t("subtitle")}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {providerIds === null ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("loadingProviders")}
            </div>
          ) : !anyProvider ? (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
              {t("noProviders")}
            </div>
          ) : (
            <>
              {oauthProviders.length > 0 && (
                <div className="space-y-3">
                  {oauthProviders.map((id) => {
                    const meta = OAUTH_META[id];
                    return (
                      <Button
                        key={id}
                        onClick={() => handleOAuthSignIn(id)}
                        variant="outline"
                        className="h-12 w-full justify-center gap-3 text-base font-medium"
                        disabled={busy}
                      >
                        {loadingProvider === id ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          meta.icon
                        )}
                        {loadingProvider === id ? t("connecting") : oauthLabel(meta.name)}
                      </Button>
                    );
                  })}
                </div>
              )}

              {hasSso && (
                <>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-dashed" />
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="bg-background px-3 text-muted-foreground">
                        {t("ssoDivider")}
                      </span>
                    </div>
                  </div>
                  <Button
                    onClick={() => handleOAuthSignIn("sso")}
                    variant="outline"
                    className="h-12 w-full justify-center gap-3 border-violet-500/30 text-base font-medium hover:border-violet-500/50 hover:bg-violet-500/5"
                    disabled={busy}
                  >
                    {loadingProvider === "sso" ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Building2 className="h-5 w-5 text-violet-500" />
                    )}
                    {loadingProvider === "sso" ? t("connecting") : t("ssoLabel")}
                  </Button>
                </>
              )}

              {hasCredentials && (
                <>
                  <div className="relative my-8">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="bg-background px-4 text-center text-muted-foreground">
                        {isSignup
                          ? tSignup("demoDivider")
                          : oauthProviders.length > 0 || hasSso
                            ? t("orEmail")
                            : t("emailLabel")}
                      </span>
                    </div>
                  </div>
                  {isSignup && (
                    <p className="mb-4 text-center text-xs text-muted-foreground">
                      {tSignup("demoNote")}
                    </p>
                  )}
                  <form onSubmit={handleEmail} className="space-y-4">
                    <div className="space-y-2">
                      <label
                        htmlFor="email"
                        className="text-sm font-medium text-muted-foreground"
                      >
                        {t("emailLabel")}
                      </label>
                      <Input
                        id="email"
                        type="email"
                        placeholder={t("emailPlaceholder")}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-12"
                        required
                        disabled={busy}
                      />
                    </div>
                    <Button
                      type="submit"
                      className="h-12 w-full text-base"
                      disabled={busy || !email}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("connecting")}
                        </>
                      ) : isSignup ? (
                        tSignup("demoSubmit")
                      ) : (
                        t("emailSubmit")
                      )}
                    </Button>
                  </form>
                </>
              )}
            </>
          )}

          {/* Consent (signup) */}
          {isSignup && (
            <p className="mt-6 text-center text-xs text-muted-foreground">
              {tSignup("consentPrefix")} {legalLinks}.
            </p>
          )}

          {/* Cross-link */}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isSignup ? tSignup("haveAccount") : t("noAccount")}{" "}
            <Link
              href={isSignup ? "/login" : "/signup"}
              className="font-medium text-primary hover:underline"
            >
              {isSignup ? tSignup("loginCta") : t("signupCta")}
            </Link>
          </p>

          {/* Terms (login only — signup shows consent above) */}
          {!isSignup && (
            <p className="mt-6 text-center text-xs text-muted-foreground">
              {t("termsPrefix")} {legalLinks}.
            </p>
          )}
        </div>
      </div>

      {/* Right: static showcase */}
      <div className="hidden bg-gradient-to-br from-violet-500/20 via-purple-500/20 to-pink-500/20 lg:flex lg:w-1/2 lg:flex-col lg:items-center lg:justify-center lg:p-12">
        <div className="max-w-lg text-center">
          <h2 className="text-3xl font-bold tracking-tight">{t("asideTitle")}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("asideSubtitle")}</p>

          <div className="mt-12 grid grid-cols-2 gap-4">
            {[
              { icon: Calendar, tone: "text-blue-500", bg: "bg-blue-500/10", key: "Calendar" },
              { icon: CheckSquare, tone: "text-green-500", bg: "bg-green-500/10", key: "Tasks" },
              { icon: Target, tone: "text-orange-500", bg: "bg-orange-500/10", key: "Goals" },
              { icon: BarChart3, tone: "text-purple-500", bg: "bg-purple-500/10", key: "Analytics" },
            ].map(({ icon: Icon, tone, bg, key }) => (
              <div
                key={key}
                className="rounded-xl border bg-card/80 p-4 text-left backdrop-blur-sm"
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bg}`}>
                  <Icon className={`h-5 w-5 ${tone}`} />
                </div>
                <h3 className="mt-3 font-semibold">{t(`feature${key}`)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t(`feature${key}Desc`)}</p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-sm text-muted-foreground">{t("trust")}</p>
        </div>
      </div>
    </div>
  );
}
