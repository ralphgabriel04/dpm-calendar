"use client";

import { useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { useSession } from "next-auth/react";
import {
  Users,
  UserPlus,
  Trash2,
  LogOut,
  Mail,
  X,
  Crown,
  Link2,
  Copy,
  Plus,
  BarChart3,
  CheckCircle2,
  Vote,
  MessageSquare,
  Send,
  Activity,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/infrastructure/trpc/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/components/ui/Button";
import { Input } from "@/shared/components/ui/Input";
import { Textarea } from "@/shared/components/ui/Textarea";
import { Badge } from "@/shared/components/ui/Badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/shared/components/ui/Select";
import { StateView, EmptyState } from "@/shared/components/feedback";

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Propriétaire",
  ADMIN: "Administrateur",
  MEMBER: "Membre",
  VIEWER: "Lecteur",
};

export default function CollaborationPage() {
  const utils = trpc.useUtils();
  const [pickedSpaceId, setPickedSpaceId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER" | "VIEWER">("MEMBER");
  const [newSpaceName, setNewSpaceName] = useState("");

  const spacesQuery = trpc.spaces.list.useQuery();
  const spaces = useMemo(() => spacesQuery.data ?? [], [spacesQuery.data]);

  const effectiveSpaceId =
    pickedSpaceId ?? spaces.find((s) => s.isPersonal)?.id ?? spaces[0]?.id ?? null;
  const selectedSpace = spaces.find((s) => s.id === effectiveSpaceId) ?? null;
  const myRole = selectedSpace?.role;
  const canManage = myRole === "OWNER" || myRole === "ADMIN";

  const membersQuery = trpc.spaces.members.useQuery(
    { spaceId: effectiveSpaceId! },
    { enabled: !!effectiveSpaceId }
  );
  const invitesQuery = trpc.spaces.listInvites.useQuery(
    { spaceId: effectiveSpaceId! },
    { enabled: !!effectiveSpaceId && canManage }
  );

  const invalidate = () => utils.spaces.invalidate();

  const inviteMutation = trpc.spaces.invite.useMutation({
    onSuccess: (res) => {
      invalidate();
      setInviteEmail("");
      if (res.emailSent) toast.success("Invitation envoyée par email");
      else toast.success("Invitation créée", { description: `Lien : ${res.inviteUrl}` });
    },
    onError: (e) => toast.error("Invitation impossible", { description: e.message }),
  });
  const revokeInvite = trpc.spaces.revokeInvite.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Invitation révoquée");
    },
  });
  const updateRole = trpc.spaces.updateRole.useMutation({
    onSuccess: () => invalidate(),
    onError: (e) => toast.error("Changement de rôle impossible", { description: e.message }),
  });
  const removeMember = trpc.spaces.removeMember.useMutation({
    onSuccess: () => {
      invalidate();
      toast.success("Membre retiré");
    },
    onError: (e) => toast.error("Retrait impossible", { description: e.message }),
  });
  const leaveSpace = trpc.spaces.leave.useMutation({
    onSuccess: () => {
      setPickedSpaceId(null);
      invalidate();
      toast.success("Vous avez quitté l'espace");
    },
    onError: (e) => toast.error("Impossible de quitter", { description: e.message }),
  });
  const createSpace = trpc.spaces.create.useMutation({
    onSuccess: (space) => {
      setPickedSpaceId(space.id);
      setNewSpaceName("");
      invalidate();
      toast.success("Espace créé");
    },
    onError: (e) => toast.error("Création impossible", { description: e.message }),
  });

  const handleInvite = () => {
    if (!effectiveSpaceId || !inviteEmail.trim()) return;
    inviteMutation.mutate({ spaceId: effectiveSpaceId, email: inviteEmail.trim(), role: inviteRole });
  };

  return (
    <div className="flex h-full flex-col overflow-auto">
      <header className="flex flex-col gap-2 border-b bg-card px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <Users className="h-5 w-5" />
          Collaboration
        </h1>
        {spaces.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Espace :</span>
            <Select value={effectiveSpaceId ?? ""} onValueChange={setPickedSpaceId}>
              <SelectTrigger className="h-9 w-56 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {spaces.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                    {s.isPersonal ? " (perso)" : ""} · {ROLE_LABEL[s.role] ?? s.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 space-y-8 p-4 md:p-6">
        {spacesQuery.isPending ? (
          <StateView kind="loading" rows={4} />
        ) : spacesQuery.isError ? (
          <StateView kind="error" onRetry={() => spacesQuery.refetch()} />
        ) : spaces.length === 0 || !effectiveSpaceId ? (
          <EmptyState
            icon={Users}
            title="Aucun espace"
            description="Créez un espace pour collaborer avec d'autres personnes."
          />
        ) : (
          <>
            {/* Create space + leave */}
            <section className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-end gap-2">
                <div>
                  <label className="text-[11px] text-muted-foreground">Nouvel espace</label>
                  <Input
                    value={newSpaceName}
                    onChange={(e) => setNewSpaceName(e.target.value)}
                    placeholder="Nom de l'espace"
                    className="mt-0.5 h-9 w-56 text-sm"
                    onKeyDown={(e) => e.key === "Enter" && newSpaceName.trim() && createSpace.mutate({ name: newSpaceName.trim() })}
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => newSpaceName.trim() && createSpace.mutate({ name: newSpaceName.trim() })}
                  disabled={!newSpaceName.trim() || createSpace.isPending}
                >
                  Créer
                </Button>
              </div>
              {!selectedSpace?.isPersonal && myRole !== "OWNER" && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    if (window.confirm("Quitter cet espace ?")) leaveSpace.mutate({ spaceId: effectiveSpaceId });
                  }}
                >
                  <LogOut className="mr-1.5 h-4 w-4" />
                  Quitter
                </Button>
              )}
            </section>

            {/* Members */}
            <section className="space-y-3">
              <h2 className="text-sm font-medium text-muted-foreground">
                Membres {membersQuery.data ? `(${membersQuery.data.length})` : ""}
              </h2>
              {membersQuery.isPending ? (
                <StateView kind="loading" rows={3} className="[&_.skeleton]:h-14" />
              ) : membersQuery.isError ? (
                <StateView kind="error" onRetry={() => membersQuery.refetch()} />
              ) : (
                <ul className="divide-y rounded-xl border bg-card">
                  {(membersQuery.data ?? []).map((m) => {
                    const isOwner = m.role === "OWNER";
                    return (
                      <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium uppercase">
                          {(m.user.name ?? m.user.email ?? "?").charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                            {m.user.name ?? m.user.email}
                            {isOwner && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
                        </div>
                        {canManage && !isOwner ? (
                          <div className="flex items-center gap-1.5">
                            <Select
                              value={m.role}
                              onValueChange={(v) =>
                                updateRole.mutate({
                                  spaceId: effectiveSpaceId,
                                  userId: m.userId,
                                  role: v as "ADMIN" | "MEMBER" | "VIEWER",
                                })
                              }
                            >
                              <SelectTrigger className="h-8 w-32 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ADMIN">Administrateur</SelectItem>
                                <SelectItem value="MEMBER">Membre</SelectItem>
                                <SelectItem value="VIEWER">Lecteur</SelectItem>
                              </SelectContent>
                            </Select>
                            <button
                              onClick={() =>
                                removeMember.mutate({ spaceId: effectiveSpaceId, userId: m.userId })
                              }
                              className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              aria-label="Retirer le membre"
                              title="Retirer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            {ROLE_LABEL[m.role] ?? m.role}
                          </Badge>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Invitations (ADMIN+) */}
            {canManage ? (
              <section className="space-y-3">
                <h2 className="text-sm font-medium text-muted-foreground">Invitations</h2>
                <div className="rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[12rem] flex-1">
                      <label className="text-[11px] text-muted-foreground">Email</label>
                      <Input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="personne@exemple.com"
                        className="mt-0.5 h-9 text-sm"
                        onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">Rôle</label>
                      <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as typeof inviteRole)}>
                        <SelectTrigger className="mt-0.5 h-9 w-32 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">Administrateur</SelectItem>
                          <SelectItem value="MEMBER">Membre</SelectItem>
                          <SelectItem value="VIEWER">Lecteur</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={handleInvite} disabled={!inviteEmail.trim() || inviteMutation.isPending}>
                      <UserPlus className="mr-1.5 h-4 w-4" />
                      Inviter
                    </Button>
                  </div>

                  {/* Pending invites */}
                  <div className="mt-4">
                    {invitesQuery.isPending ? (
                      <StateView kind="loading" rows={1} className="[&_.skeleton]:h-8" />
                    ) : invitesQuery.isError ? (
                      <StateView kind="error" onRetry={() => invitesQuery.refetch()} />
                    ) : (invitesQuery.data ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground">Aucune invitation en attente.</p>
                    ) : (
                      <ul className="space-y-1">
                        {(invitesQuery.data ?? []).map((inv) => (
                          <li key={inv.id} className="flex items-center gap-2 text-sm">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="flex-1 truncate">{inv.email}</span>
                            <Badge variant="outline" className="text-[10px]">
                              {ROLE_LABEL[inv.role] ?? inv.role}
                            </Badge>
                            <button
                              onClick={() => revokeInvite.mutate({ inviteId: inv.id })}
                              className="rounded p-1 text-muted-foreground hover:text-destructive"
                              aria-label="Révoquer l'invitation"
                              title="Révoquer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <p className={cn("rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground")}>
                Seuls les administrateurs et le propriétaire peuvent gérer les membres et invitations.
              </p>
            )}
          </>
        )}

        {/* Share links (user-level, independent of the selected space) */}
        <ShareLinksSection />

        {/* Meeting polls (user-level) */}
        <PollsSection />

        {/* Recent activity (derived from real timestamped rows) */}
        <ActivitySection />

        {/* Event discussion (real comment.* backend, event-scoped) */}
        <CommentsSection />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function copyToClipboard(url: string) {
  navigator.clipboard?.writeText(url).then(
    () => toast.success("Lien copié"),
    () => toast.error("Copie impossible")
  );
}

const SHARE_TYPE_LABEL: Record<string, string> = {
  AVAILABILITY: "Disponibilités",
  CALENDAR: "Calendrier",
  EVENT: "Événement",
  TASK_LIST: "Liste de tâches",
};

function ShareLinksSection() {
  const utils = trpc.useUtils();
  const [type, setType] = useState<"AVAILABILITY" | "CALENDAR">("AVAILABILITY");
  const [permission, setPermission] = useState<"VIEW" | "EDIT" | "ADMIN">("VIEW");
  const [calendarId, setCalendarId] = useState<string>("");
  const [expiresAt, setExpiresAt] = useState<string>("");

  const linksQuery = trpc.sharing.listLinks.useQuery();
  const calendarsQuery = trpc.calendar.list.useQuery(undefined, { enabled: type === "CALENDAR" });

  const createLink = trpc.sharing.createLink.useMutation({
    onSuccess: () => {
      utils.sharing.listLinks.invalidate();
      setExpiresAt("");
      toast.success("Lien de partage créé");
    },
    onError: (e) => toast.error("Création impossible", { description: e.message }),
  });
  const revokeLink = trpc.sharing.revokeLink.useMutation({
    onSuccess: () => {
      utils.sharing.listLinks.invalidate();
      toast.success("Lien révoqué");
    },
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const handleCreate = () => {
    if (type === "CALENDAR" && !calendarId) {
      toast.error("Choisissez un calendrier");
      return;
    }
    createLink.mutate({
      type,
      permission,
      resourceType: type === "CALENDAR" ? "calendar" : "availability",
      resourceId: type === "CALENDAR" ? calendarId : undefined,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Link2 className="h-4 w-4" /> Liens de partage
      </h2>
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-[11px] text-muted-foreground">Type</label>
            <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
              <SelectTrigger className="mt-0.5 h-9 w-40 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABILITY">Disponibilités</SelectItem>
                <SelectItem value="CALENDAR">Calendrier</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {type === "CALENDAR" && (
            <div>
              <label className="text-[11px] text-muted-foreground">Calendrier</label>
              <Select value={calendarId} onValueChange={setCalendarId}>
                <SelectTrigger className="mt-0.5 h-9 w-40 text-sm"><SelectValue placeholder="Choisir" /></SelectTrigger>
                <SelectContent>
                  {(calendarsQuery.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <label className="text-[11px] text-muted-foreground">Permission</label>
            <Select value={permission} onValueChange={(v) => setPermission(v as typeof permission)}>
              <SelectTrigger className="mt-0.5 h-9 w-32 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="VIEW">Lecture</SelectItem>
                <SelectItem value="EDIT">Édition</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Expiration (option.)</label>
            <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="mt-0.5 h-9 text-sm" />
          </div>
          <Button onClick={handleCreate} disabled={createLink.isPending}>
            <Plus className="mr-1.5 h-4 w-4" /> Créer
          </Button>
        </div>

        <div className="mt-4">
          {linksQuery.isPending ? (
            <StateView kind="loading" rows={2} className="[&_.skeleton]:h-10" />
          ) : linksQuery.isError ? (
            <StateView kind="error" onRetry={() => linksQuery.refetch()} />
          ) : (linksQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">Aucun lien actif.</p>
          ) : (
            <ul className="divide-y">
              {(linksQuery.data ?? []).map((l) => (
                <li key={l.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {SHARE_TYPE_LABEL[l.type] ?? l.type}
                      <Badge variant="outline" className="ml-2 text-[10px]">{l.permission}</Badge>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.accessCount} accès{l.expiresAt ? ` · expire le ${format(new Date(l.expiresAt), "d MMM yyyy", { locale: fr })}` : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(`${origin}/shared/${l.token}`)}
                    className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                    title="Copier le lien" aria-label="Copier le lien"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => revokeLink.mutate({ id: l.id })}
                    className="rounded p-1.5 text-muted-foreground hover:text-destructive"
                    title="Révoquer" aria-label="Révoquer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function PollsSection() {
  const utils = trpc.useUtils();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(60);
  const [slots, setSlots] = useState<string[]>([""]);
  const [expandedToken, setExpandedToken] = useState<string | null>(null);

  const pollsQuery = trpc.sharing.listPolls.useQuery();
  const pollDetail = trpc.sharing.getPoll.useQuery(
    { token: expandedToken ?? "" },
    { enabled: !!expandedToken }
  );

  const createPoll = trpc.sharing.createPoll.useMutation({
    onSuccess: () => {
      utils.sharing.listPolls.invalidate();
      setTitle("");
      setDescription("");
      setSlots([""]);
      toast.success("Sondage créé");
    },
    onError: (e) => toast.error("Création impossible", { description: e.message }),
  });
  const finalizePoll = trpc.sharing.finalizePoll.useMutation({
    onSuccess: () => {
      utils.sharing.listPolls.invalidate();
      toast.success("Créneau final choisi");
    },
    onError: (e) => toast.error("Finalisation impossible", { description: e.message }),
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const handleCreate = () => {
    const valid = slots.filter(Boolean);
    if (!title.trim() || valid.length === 0) {
      toast.error("Titre et au moins un créneau requis");
      return;
    }
    createPoll.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      duration,
      proposedSlots: valid.map((s) => {
        const start = new Date(s);
        return { startAt: start, endAt: new Date(start.getTime() + duration * 60_000) };
      }),
    });
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Vote className="h-4 w-4" /> Sondages de réunion
      </h2>

      {/* Create */}
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du sondage" className="h-9 text-sm" />
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (option.)" className="h-9 text-sm" />
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="text-[11px] text-muted-foreground">Durée</label>
            <Select value={String(duration)} onValueChange={(v) => setDuration(parseInt(v))}>
              <SelectTrigger className="mt-0.5 h-9 w-28 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[30, 45, 60, 90, 120].map((d) => (
                  <SelectItem key={d} value={String(d)}>{d} min</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-[11px] text-muted-foreground">Créneaux proposés</label>
          {slots.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                type="datetime-local"
                value={s}
                onChange={(e) => setSlots((arr) => arr.map((v, j) => (j === i ? e.target.value : v)))}
                className="h-9 text-sm"
              />
              {slots.length > 1 && (
                <button onClick={() => setSlots((arr) => arr.filter((_, j) => j !== i))} className="rounded p-1.5 text-muted-foreground hover:text-destructive" aria-label="Retirer">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setSlots((arr) => [...arr, ""])}>
            <Plus className="mr-1 h-4 w-4" /> Ajouter un créneau
          </Button>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleCreate} disabled={createPoll.isPending}>Créer le sondage</Button>
        </div>
      </div>

      {/* List */}
      {pollsQuery.isPending ? (
        <StateView kind="loading" rows={2} className="[&_.skeleton]:h-16" />
      ) : pollsQuery.isError ? (
        <StateView kind="error" onRetry={() => pollsQuery.refetch()} />
      ) : (pollsQuery.data ?? []).length === 0 ? (
        <EmptyState icon={Vote} title="Aucun sondage" description="Créez un sondage pour trouver un créneau commun." />
      ) : (
        <ul className="space-y-2">
          {(pollsQuery.data ?? []).map((p) => {
            const finalized = !p.isActive && !!p.finalSlot;
            const proposed = (p.proposedSlots as Array<{ startAt: string; endAt: string }>) ?? [];
            return (
              <li key={p.id} className="rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {p._count.responses} réponse(s) · {proposed.length} créneau(x)
                      {finalized && (
                        <span className="ml-1 inline-flex items-center gap-1 text-green-500">
                          <CheckCircle2 className="h-3 w-3" /> finalisé
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => copyToClipboard(`${origin}/poll/${p.token}`)} className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Copier le lien de vote" aria-label="Copier">
                      <Copy className="h-4 w-4" />
                    </button>
                    <Button size="sm" variant="ghost" onClick={() => setExpandedToken(expandedToken === p.token ? null : p.token)}>
                      <BarChart3 className="mr-1 h-4 w-4" /> Résultats
                    </Button>
                  </div>
                </div>

                {/* Results + finalize */}
                {expandedToken === p.token && (
                  <div className="mt-3 border-t pt-3">
                    {pollDetail.isPending ? (
                      <StateView kind="loading" rows={2} className="[&_.skeleton]:h-8" />
                    ) : pollDetail.isError ? (
                      <StateView kind="error" onRetry={() => pollDetail.refetch()} />
                    ) : (
                      <ul className="space-y-1.5">
                        {proposed.map((slot, idx) => {
                          const yes = (pollDetail.data?.responses ?? []).filter((r) => {
                            const v = (r.votes as Record<string, string>) ?? {};
                            return v[String(idx)] === "yes";
                          }).length;
                          return (
                            <li key={idx} className="flex items-center gap-2 text-sm">
                              <span className="flex-1 tabular-nums">
                                {format(new Date(slot.startAt), "EEE d MMM HH:mm", { locale: fr })}
                              </span>
                              <span className="text-xs text-green-500">{yes} oui</span>
                              {!finalized && (
                                <Button size="sm" variant="outline" onClick={() => finalizePoll.mutate({ pollId: p.id, selectedSlotIndex: idx })} disabled={finalizePoll.isPending}>
                                  Choisir
                                </Button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Activity — derived strictly from REAL, timestamped rows (share links + polls).
 * There is no activity/audit-log backend for role changes/revocations, so those
 * are intentionally NOT shown (no fabricated events). See MIGRATION_DESIGN_MATRIX.
 */
function ActivitySection() {
  const linksQuery = trpc.sharing.listLinks.useQuery();
  const pollsQuery = trpc.sharing.listPolls.useQuery();

  const items = useMemo(() => {
    const links = (linksQuery.data ?? []).map((l) => ({
      id: `link-${l.id}`,
      at: new Date(l.createdAt),
      icon: Link2 as React.ElementType,
      text: `Lien de partage créé (${SHARE_TYPE_LABEL[l.type] ?? l.type})`,
    }));
    const polls = (pollsQuery.data ?? []).map((p) => ({
      id: `poll-${p.id}`,
      at: new Date(p.createdAt),
      icon: Vote as React.ElementType,
      text: p.isActive ? `Sondage créé : « ${p.title} »` : `Sondage finalisé : « ${p.title} »`,
    }));
    return [...links, ...polls].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 15);
  }, [linksQuery.data, pollsQuery.data]);

  const isPending = linksQuery.isPending || pollsQuery.isPending;
  const isError = linksQuery.isError || pollsQuery.isError;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Activity className="h-4 w-4" /> Activité récente
      </h2>
      {isPending ? (
        <StateView kind="loading" rows={3} className="[&_.skeleton]:h-8" />
      ) : isError ? (
        <StateView
          kind="error"
          onRetry={() => {
            linksQuery.refetch();
            pollsQuery.refetch();
          }}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Aucune activité récente"
          description="Les liens de partage et sondages créés apparaîtront ici."
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <it.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate">{it.text}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatDistanceToNow(it.at, { addSuffix: true, locale: fr })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Basée sur des enregistrements réels (liens, sondages). L&apos;historique des
        changements de rôle/révocations n&apos;est pas journalisé côté backend.
      </p>
    </section>
  );
}

/** Event discussion — real, event-scoped comment.* backend. */
function CommentsSection() {
  const { data: session } = useSession();
  const myId = session?.user?.id;
  const utils = trpc.useUtils();
  const [eventId, setEventId] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const range = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { start, end: new Date(start.getTime() + 30 * 864e5) };
  }, []);
  const eventsQuery = trpc.event.list.useQuery({ startDate: range.start, endDate: range.end });

  const commentsQuery = trpc.comment.listForEvent.useQuery(
    { eventId },
    { enabled: !!eventId }
  );

  const refresh = () => utils.comment.listForEvent.invalidate({ eventId });
  const create = trpc.comment.create.useMutation({
    onSuccess: () => {
      setDraft("");
      refresh();
    },
    onError: (e) => toast.error("Commentaire non publié", { description: e.message }),
  });
  const update = trpc.comment.update.useMutation({
    onSuccess: () => {
      setEditingId(null);
      refresh();
    },
    onError: (e) => toast.error("Modification impossible", { description: e.message }),
  });
  const remove = trpc.comment.delete.useMutation({
    onSuccess: () => {
      refresh();
      toast.success("Commentaire supprimé");
    },
  });

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <MessageSquare className="h-4 w-4" /> Discussion d&apos;événement
      </h2>
      <div className="rounded-xl border bg-card p-4">
        <Select value={eventId} onValueChange={setEventId}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Choisir un événement" />
          </SelectTrigger>
          <SelectContent>
            {(eventsQuery.data ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.title} · {format(new Date(e.startAt), "d MMM HH:mm", { locale: fr })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {!eventId ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Sélectionnez un événement pour voir et ajouter des commentaires.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {/* Composer */}
            <div className="flex items-start gap-2">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ajouter un commentaire…"
                className="min-h-[64px] text-sm"
              />
              <Button
                onClick={() => draft.trim() && create.mutate({ eventId, content: draft.trim() })}
                disabled={!draft.trim() || create.isPending}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>

            {commentsQuery.isPending ? (
              <StateView kind="loading" rows={2} className="[&_.skeleton]:h-12" />
            ) : commentsQuery.isError ? (
              <StateView kind="error" onRetry={() => commentsQuery.refetch()} />
            ) : (commentsQuery.data ?? []).length === 0 ? (
              <p className="py-2 text-center text-xs text-muted-foreground">Aucun commentaire.</p>
            ) : (
              <ul className="space-y-2">
                {(commentsQuery.data ?? []).map((c) => {
                  const mine = c.userId === myId;
                  return (
                    <li key={c.id} className="rounded-lg border p-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{c.user.name ?? c.user.email}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true, locale: fr })}
                        </span>
                        {mine && editingId !== c.id && (
                          <div className="ml-auto flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingId(c.id);
                                setEditDraft(c.content);
                              }}
                              className="rounded p-1 text-muted-foreground hover:text-foreground"
                              aria-label="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => remove.mutate({ id: c.id })}
                              className="rounded p-1 text-muted-foreground hover:text-destructive"
                              aria-label="Supprimer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      {editingId === c.id ? (
                        <div className="mt-1.5 flex items-start gap-2">
                          <Textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="min-h-[48px] text-sm"
                          />
                          <div className="flex flex-col gap-1">
                            <Button
                              size="sm"
                              onClick={() => editDraft.trim() && update.mutate({ id: c.id, content: editDraft.trim() })}
                              disabled={update.isPending}
                            >
                              OK
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                              Annuler
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap text-sm">{c.content}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
