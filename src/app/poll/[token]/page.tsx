"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarClock,
  Clock,
  Loader2,
  Lock,
  Check,
  CheckCircle2,
  LinkIcon,
  AlertTriangle,
} from "lucide-react";
import { trpc } from "@/infrastructure/trpc/client";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Input";
import { cn } from "@/shared/lib/utils";

type Choice = "yes" | "maybe" | "no";
interface Slot {
  startAt: string;
  endAt: string;
}

/**
 * Public meeting-poll voting page (Wave 8b).
 *
 * Consumes public `sharing.getPoll` + `sharing.votePoll` — no auth. Handles
 * invalid/finalized (NOT_FOUND), past-deadline (read-only results), loading and
 * error, with saving/error/success on the vote itself. Results (per-slot "yes"
 * tallies) are derived from the poll's own responses.
 */
export default function PollPage() {
  const { token } = useParams<{ token: string }>();
  const t = useTranslations("poll");
  const locale = useLocale();

  const query = trpc.sharing.getPoll.useQuery(
    { token },
    { retry: false, enabled: Boolean(token) }
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [comment, setComment] = useState("");
  const [votes, setVotes] = useState<Record<string, Choice>>({});
  const [submitted, setSubmitted] = useState(false);

  const voteMutation = trpc.sharing.votePoll.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      query.refetch();
      toast.success(t("successTitle"));
    },
    onError: (err) => toast.error(t("voteError"), { description: err.message }),
  });

  const fmt = (d: string) =>
    new Date(d).toLocaleString(locale, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  const fmtDate = (d: string | Date) =>
    new Date(d).toLocaleString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const poll = query.data;
  const slots: Slot[] = (poll?.proposedSlots as Slot[] | undefined) ?? [];
  const responses = poll?.responses ?? [];
  const closed = Boolean(poll?.deadline && new Date(poll.deadline) < new Date());

  const yesCount = (slotKey: string) =>
    responses.filter(
      (r) => (r.votes as Record<string, string>)?.[slotKey] === "yes"
    ).length;

  const canSubmit =
    /.+@.+\..+/.test(email) && Object.keys(votes).length > 0 && !closed;

  const submit = () => {
    if (!canSubmit) {
      toast.error(t("validation"));
      return;
    }
    voteMutation.mutate({
      token,
      email,
      name: name || undefined,
      votes,
      comment: comment || undefined,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-card px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <Link href="/" className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-primary" />
            <span className="font-bold">{t("brand")}</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center p-4 md:p-8">
        <div className="w-full max-w-2xl">
          {query.isLoading ? (
            <Centered>
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </Centered>
          ) : query.isError || !poll ? (
            <MessageCard
              icon={<Lock className="h-6 w-6" />}
              title={t("unavailableTitle")}
              desc={t("unavailableDesc")}
            />
          ) : (
            <div className="space-y-4">
              {/* Poll header */}
              <div className="rounded-xl border bg-card p-5">
                <h1 className="text-lg font-bold">{poll.title}</h1>
                {poll.user?.name && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {t("organizer", { name: poll.user.name })}
                  </p>
                )}
                {poll.description && (
                  <p className="mt-3 whitespace-pre-wrap text-sm">{poll.description}</p>
                )}
                {poll.deadline && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {t("deadline", { date: fmtDate(poll.deadline) })}
                  </p>
                )}
              </div>

              {closed && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 text-amber-600" />
                  <div className="text-sm">
                    <p className="font-semibold text-amber-700 dark:text-amber-400">
                      {t("closedTitle")}
                    </p>
                    <p className="text-muted-foreground">{t("closedDesc")}</p>
                  </div>
                </div>
              )}

              {submitted && (
                <div className="flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/5 p-4">
                  <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-green-600" />
                  <div className="text-sm">
                    <p className="font-semibold">{t("successTitle")}</p>
                    <p className="text-muted-foreground">{t("successDesc")}</p>
                  </div>
                </div>
              )}

              {/* Slots */}
              <div className="rounded-xl border bg-card">
                <div className="border-b px-4 py-3">
                  <h2 className="font-semibold">{t("chooseSlots")}</h2>
                  <p className="text-xs text-muted-foreground">
                    {responses.length > 0
                      ? t("responsesCount", { count: responses.length })
                      : t("noResponses")}
                  </p>
                </div>
                <ul className="divide-y">
                  {slots.map((slot, i) => {
                    const key = String(i);
                    const choice = votes[key];
                    const n = yesCount(key);
                    return (
                      <li key={i} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{fmt(slot.startAt)}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(slot.startAt).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            –{" "}
                            {new Date(slot.endAt).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                            {responses.length > 0 && (
                              <span className="ml-2 text-green-600">
                                · {t("yesCount", { count: n })}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          {(["yes", "maybe", "no"] as const).map((c) => (
                            <button
                              key={c}
                              type="button"
                              disabled={closed || submitted}
                              onClick={() => setVotes((v) => ({ ...v, [key]: c }))}
                              aria-pressed={choice === c}
                              className={cn(
                                "h-8 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-60",
                                choice === c
                                  ? c === "yes"
                                    ? "border-green-500 bg-green-500/10 text-green-700 dark:text-green-400"
                                    : c === "maybe"
                                      ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                      : "border-red-500 bg-red-500/10 text-red-700 dark:text-red-400"
                                  : "border-border text-muted-foreground hover:bg-accent"
                              )}
                            >
                              {t(c)}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Vote form */}
              {!closed && !submitted && (
                <div className="space-y-3 rounded-xl border bg-card p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("yourName")}
                      aria-label={t("yourName")}
                    />
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("emailPlaceholder")}
                      aria-label={t("yourEmail")}
                      required
                    />
                  </div>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t("comment")}
                    rows={2}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button
                    onClick={submit}
                    disabled={!canSubmit || voteMutation.isPending}
                    className="w-full gap-2"
                  >
                    {voteMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("submitting")}
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        {t("submit")}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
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

function MessageCard({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon}
      </div>
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
