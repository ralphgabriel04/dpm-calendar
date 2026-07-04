"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Shield,
  ArrowLeft,
  FileDown,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { ExportDataButton } from "@/features/auth/components/ExportDataButton";
import { DeleteAccountDialog } from "@/features/auth/components/DeleteAccountDialog";
import { SettingCard } from "@/features/settings/components/primitives";
import { ConnectedAppsSection } from "@/features/privacy/components/ConnectedAppsSection";
import { AccessLogSection } from "@/features/privacy/components/AccessLogSection";
import { SessionsSection } from "@/features/privacy/components/SessionsSection";

export default function PrivacyCenterPage() {
  const t = useTranslations("privacyCenter");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { data: currentUser } = trpc.user.me.useQuery();

  return (
    <div className="flex h-full flex-col">
      <header className="border-b bg-card px-4 py-3">
        <Link
          href="/settings"
          className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("back")}
        </Link>
        <h1 className="text-lg font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Reassurance banner */}
          <div className="flex items-start gap-3 rounded-xl border border-green-500/25 bg-green-500/5 p-4">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-500/15">
              <Shield className="h-4 w-4 text-green-600" />
            </div>
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">
                {t("banner.title")}
              </span>{" "}
              {t("banner.body")}
            </p>
          </div>

          {/* Data export */}
          <SettingCard title={t("data.title")} icon={FileDown}>
            <p className="mb-1 text-sm text-muted-foreground">
              {t("data.description")}
            </p>
            <p className="mb-3 text-xs text-muted-foreground">
              {t("data.includes")}
            </p>
            <ExportDataButton />
          </SettingCard>

          {/* Connected apps & permissions */}
          <ConnectedAppsSection />

          {/* Access log */}
          <AccessLogSection />

          {/* Active sessions */}
          <SessionsSection />

          {/* Danger zone */}
          <section className="rounded-xl border border-red-500/50 bg-card">
            <div className="flex items-center gap-3 border-b border-red-500/30 bg-red-500/5 px-4 py-3">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <h2 className="font-medium text-red-700 dark:text-red-400">
                {t("danger.title")}
              </h2>
            </div>
            <div className="space-y-3 p-4">
              <p className="text-sm text-muted-foreground">
                {t("danger.description")}
              </p>
              <Button
                variant="destructive"
                onClick={() => setDeleteDialogOpen(true)}
                disabled={!currentUser?.email}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                {t("danger.deleteAccount")}
              </Button>
            </div>
          </section>
        </div>
      </div>

      {currentUser?.email && (
        <DeleteAccountDialog
          userEmail={currentUser.email}
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
        />
      )}
    </div>
  );
}
