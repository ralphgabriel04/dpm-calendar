"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  LinkIcon,
  Loader2,
  Lock,
  Eye,
} from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import { trpc } from "@/infrastructure/trpc/client";
import type { AppRouter } from "@/infrastructure/api/root";
import { Button } from "@/shared/components/ui/Button";

type Content = inferRouterOutputs<AppRouter>["sharing"]["getSharedContent"];

// The union of `data` shapes collapses in inference, so we cast to these minimal
// shapes per branch — the runtime shape is guaranteed by the checked `type`.
interface SharedEvent {
  id: string;
  title: string;
  startAt: Date;
  endAt: Date;
  isAllDay: boolean;
  location: string | null;
  description: string | null;
}
interface SharedCalendar {
  name: string;
  color: string | null;
  events: SharedEvent[];
}
interface SharedAvailability {
  busyTimes: { startAt: Date; endAt: Date }[];
}

/**
 * Public, read-only view of a shared link (Wave 8a).
 *
 * Consumes the public `sharing.getSharedContent` procedure — no auth, no editing.
 * Handles invalid/revoked (NOT_FOUND) and expired (FORBIDDEN) tokens plus
 * loading / empty / error. Rendered outside the dashboard shell.
 */
export default function SharedPage() {
  const { token } = useParams<{ token: string }>();
  const t = useTranslations("shared");
  const locale = useLocale();

  const query = trpc.sharing.getSharedContent.useQuery(
    { token },
    { retry: false, enabled: Boolean(token) }
  );

  const fmt = (d: Date | string) =>
    new Date(d).toLocaleString(locale, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  const fmtRange = (start: Date | string, end: Date | string) =>
    `${fmt(start)} – ${new Date(end).toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-card px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            <span className="font-bold">{t("brand")}</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
            <Eye className="h-3.5 w-3.5" />
            {t("readOnly")}
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center p-4 md:p-8">
        <div className="w-full max-w-2xl">
          {query.isLoading ? (
            <Centered>
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </Centered>
          ) : query.isError ? (
            <ErrorCard
              expired={query.error.data?.code === "FORBIDDEN"}
              t={t}
              onRetry={() => query.refetch()}
            />
          ) : (
            <SharedContent content={query.data} t={t} fmt={fmt} fmtRange={fmtRange} />
          )}

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <LinkIcon className="mr-1 inline h-3 w-3" />
            {t("poweredBy")}
          </p>
        </div>
      </main>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center rounded-xl border bg-card">
      {children}
    </div>
  );
}

function ErrorCard({
  expired,
  t,
  onRetry,
}: {
  expired: boolean;
  t: ReturnType<typeof useTranslations>;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {expired ? <Clock className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
      </div>
      <h1 className="text-lg font-semibold">
        {expired ? t("expiredTitle") : t("invalidTitle")}
      </h1>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {expired ? t("expiredDesc") : t("invalidDesc")}
      </p>
      {!expired && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}

function SharedContent({
  content,
  t,
  fmt,
  fmtRange,
}: {
  content: Content | undefined;
  t: ReturnType<typeof useTranslations>;
  fmt: (d: Date | string) => string;
  fmtRange: (s: Date | string, e: Date | string) => string;
}) {
  if (!content || content.data == null) {
    return <EmptyCard t={t} />;
  }

  if (content.type === "CALENDAR") {
    const cal = content.data as SharedCalendar;
    const events = cal.events ?? [];
    return (
      <Card
        icon={<CalendarIcon className="h-5 w-5" />}
        title={cal.name || t("calendar.title")}
        subtitle={t("calendar.upcoming")}
      >
        {events.length === 0 ? (
          <Muted>{t("calendar.noEvents")}</Muted>
        ) : (
          <ul className="divide-y">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-start gap-3 py-3">
                <span
                  className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full"
                  style={{ backgroundColor: cal.color ?? "#888" }}
                />
                <div className="min-w-0">
                  <p className="font-medium">{ev.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {ev.isAllDay ? fmt(ev.startAt) : fmtRange(ev.startAt, ev.endAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  if (content.type === "AVAILABILITY") {
    const busy = (content.data as SharedAvailability).busyTimes ?? [];
    return (
      <Card
        icon={<Clock className="h-5 w-5" />}
        title={t("availability.title")}
        subtitle={t("availability.hint")}
      >
        {busy.length === 0 ? (
          <Muted>{t("availability.noBusy")}</Muted>
        ) : (
          <ul className="divide-y">
            {busy.map((slot, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5 text-sm">
                <Clock className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                <span>{fmtRange(slot.startAt, slot.endAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  if (content.type === "EVENT") {
    const ev = content.data as SharedEvent;
    return (
      <Card icon={<CalendarIcon className="h-5 w-5" />} title={ev.title} subtitle={t("event.title")}>
        <div className="space-y-2 text-sm">
          <p className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            {ev.isAllDay ? t("allDay") : fmtRange(ev.startAt, ev.endAt)}
          </p>
          {ev.location && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-4 w-4" />
              {ev.location}
            </p>
          )}
          {ev.description && (
            <p className="whitespace-pre-wrap pt-2 text-foreground">{ev.description}</p>
          )}
        </div>
      </Card>
    );
  }

  return <EmptyCard t={t} />;
}

function Card({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-semibold">{title}</h1>
          {subtitle ? (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function EmptyCard({ t }: { t: ReturnType<typeof useTranslations> }) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <CalendarIcon className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-semibold">{t("emptyTitle")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("emptyDesc")}</p>
    </div>
  );
}
