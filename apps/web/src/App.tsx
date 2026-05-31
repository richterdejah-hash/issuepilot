import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  GitPullRequest,
  Github,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Save,
  Settings,
  Tag,
  Trash2
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  apiGet,
  apiSend,
  type CurrentUser,
  type DashboardData,
  type IssueRecord,
  loginUrl,
  type PullRequestRecord,
  type Repository,
  type TemplateRecord
} from "./api.js";

type View = "dashboard" | "issues" | "pulls" | "templates";

export function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [view, setView] = useState<View>("dashboard");
  const [status, setStatus] = useState<"loading" | "ready" | "unauthorized" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  async function loadShell() {
    setStatus("loading");
    setError(null);
    try {
      const [currentUser, repoList] = await Promise.all([
        apiGet<CurrentUser>("/me"),
        apiGet<Repository[]>("/repositories")
      ]);
      setUser(currentUser);
      setRepositories(repoList);
      setSelectedRepoId((current) => current ?? repoList[0]?.id ?? null);
      setStatus("ready");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load IssuePilot.";
      if (message === "unauthorized") {
        setStatus("unauthorized");
      } else {
        setStatus("error");
        setError(message);
      }
    }
  }

  useEffect(() => {
    void loadShell();
  }, []);

  const selectedRepository = useMemo(
    () => repositories.find((repository) => repository.id === selectedRepoId) ?? null,
    [repositories, selectedRepoId]
  );

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (status === "unauthorized") {
    return <LoginScreen />;
  }

  if (status === "error") {
    return <ErrorScreen message={error ?? "Unexpected error"} onRetry={loadShell} />;
  }

  return (
    <div className="min-h-screen bg-mist text-ink">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-pine text-white">
              <ClipboardList size={22} aria-hidden />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">IssuePilot</h1>
              <p className="text-sm text-slate-500">Maintainer workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="h-9 w-9 rounded-full" />
            ) : (
              <div className="h-9 w-9 rounded-full bg-slate-200" />
            )}
            <span className="hidden text-sm font-medium sm:block">{user?.username}</span>
            <IconButton label="Refresh" onClick={loadShell}>
              <RefreshCw size={18} />
            </IconButton>
            <IconButton
              label="Log out"
              onClick={async () => {
                await apiSend("/auth/logout", "POST");
                window.location.href = "/";
              }}
            >
              <LogOut size={18} />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 px-5 py-5 lg:grid-cols-[260px_1fr]">
        <aside className="rounded border border-slate-200 bg-white p-3 shadow-panel">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">Repository</label>
          <select
            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-pine"
            value={selectedRepoId ?? ""}
            onChange={(event) => setSelectedRepoId(event.target.value)}
          >
            {repositories.map((repository) => (
              <option key={repository.id} value={repository.id}>
                {repository.fullName}
              </option>
            ))}
          </select>

          <nav className="mt-5 grid gap-1">
            <NavButton active={view === "dashboard"} icon={<LayoutDashboard size={18} />} onClick={() => setView("dashboard")}>
              Dashboard
            </NavButton>
            <NavButton active={view === "issues"} icon={<Tag size={18} />} onClick={() => setView("issues")}>
              Issues
            </NavButton>
            <NavButton active={view === "pulls"} icon={<GitPullRequest size={18} />} onClick={() => setView("pulls")}>
              Pull Requests
            </NavButton>
            <NavButton active={view === "templates"} icon={<FileText size={18} />} onClick={() => setView("templates")}>
              Templates
            </NavButton>
          </nav>
        </aside>

        <section className="min-w-0">
          {!selectedRepository ? (
            <EmptyState title="No repositories connected" text="Install the GitHub App on a repository, then reload this workspace." />
          ) : view === "dashboard" ? (
            <DashboardView repository={selectedRepository} />
          ) : view === "issues" ? (
            <IssuesView repository={selectedRepository} />
          ) : view === "pulls" ? (
            <PullRequestsView repository={selectedRepository} />
          ) : (
            <TemplatesView repository={selectedRepository} />
          )}
        </section>
      </main>
    </div>
  );
}

function LoginScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-5 text-ink">
      <section className="w-full max-w-md rounded border border-slate-200 bg-white p-8 shadow-panel">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded bg-pine text-white">
          <ClipboardList size={26} />
        </div>
        <h1 className="text-2xl font-semibold">IssuePilot</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Sign in with GitHub to review connected repositories, automation results, and reply templates.
        </p>
        <a
          href={loginUrl()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded bg-ink px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700"
        >
          <Github size={18} />
          Sign in with GitHub
        </a>
      </section>
    </main>
  );
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-mist text-ink">
      <div className="flex items-center gap-3 text-sm font-medium">
        <RefreshCw className="animate-spin" size={18} />
        Loading IssuePilot
      </div>
    </main>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-5 text-ink">
      <section className="w-full max-w-lg rounded border border-slate-200 bg-white p-6 shadow-panel">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-1 text-coral" size={22} />
          <div>
            <h1 className="text-lg font-semibold">Could not load workspace</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <button className="mt-4 rounded bg-ink px-4 py-2 text-sm font-semibold text-white" onClick={onRetry}>
              Retry
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

function DashboardView({ repository }: { repository: Repository }) {
  const { data, loading, error, reload } = useApi<DashboardData>(`/repositories/${repository.id}/dashboard`, [repository.id]);

  if (loading) return <PanelSkeleton title={repository.fullName} />;
  if (error) return <InlineError message={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div className="grid gap-5">
      <ViewHeader title={repository.fullName} subtitle="Automation health and maintainer queue" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Open issues" value={data.counts.openIssues} tone="pine" />
        <Metric label="Open PRs" value={data.counts.openPullRequests} tone="ink" />
        <Metric label="High priority" value={data.counts.highPriorityIssues} tone="coral" />
        <Metric label="Stale issues" value={data.counts.staleIssues} tone="amberline" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <ListPanel title="High Priority Issues" items={data.highPriorityIssues} empty="No high priority issues." />
        <ListPanel title="Stale Issues" items={data.staleIssues} empty="No stale issues older than 14 days." />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <section className="rounded border border-slate-200 bg-white p-5 shadow-panel">
          <h2 className="text-base font-semibold">Project Health</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <HealthItem label="Unresolved issues" value={data.health.unresolvedIssues} />
            <HealthItem label="Long-running issues" value={data.health.longRunningIssues} />
            <HealthItem label="PR merge rate" value={`${data.health.pullRequestMergeRate}%`} />
          </div>
        </section>
        <section className="rounded border border-slate-200 bg-white p-5 shadow-panel">
          <h2 className="text-base font-semibold">Recent Contributors</h2>
          <div className="mt-4 grid gap-3">
            {data.recentContributors.length ? (
              data.recentContributors.map((contributor) => (
                <div key={contributor.username} className="flex items-center gap-3">
                  {contributor.avatarUrl ? (
                    <img src={contributor.avatarUrl} alt="" className="h-9 w-9 rounded-full" />
                  ) : (
                    <div className="h-9 w-9 rounded-full bg-slate-200" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{contributor.username}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(contributor.lastActivityAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No contributor activity yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function IssuesView({ repository }: { repository: Repository }) {
  const { data, loading, error, reload } = useApi<IssueRecord[]>(`/repositories/${repository.id}/issues`, [repository.id]);

  if (loading) return <PanelSkeleton title="Issues" />;
  if (error) return <InlineError message={error} onRetry={reload} />;

  return (
    <div className="grid gap-5">
      <ViewHeader title="Issues" subtitle={repository.fullName} />
      <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-panel">
        {data?.length ? (
          <div className="divide-y divide-slate-100">
            {data.map((issue) => (
              <IssueRow key={issue.id} issue={issue} />
            ))}
          </div>
        ) : (
          <EmptyState title="No issues analyzed yet" text="New GitHub issues will appear here after webhook processing." />
        )}
      </section>
    </div>
  );
}

function PullRequestsView({ repository }: { repository: Repository }) {
  const { data, loading, error, reload } = useApi<PullRequestRecord[]>(
    `/repositories/${repository.id}/pull-requests`,
    [repository.id]
  );

  if (loading) return <PanelSkeleton title="Pull Requests" />;
  if (error) return <InlineError message={error} onRetry={reload} />;

  return (
    <div className="grid gap-5">
      <ViewHeader title="Pull Requests" subtitle={repository.fullName} />
      <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-panel">
        {data?.length ? (
          <div className="divide-y divide-slate-100">
            {data.map((pullRequest) => (
              <PullRequestRow key={pullRequest.id} pullRequest={pullRequest} />
            ))}
          </div>
        ) : (
          <EmptyState title="No pull requests checked yet" text="IssuePilot will list new PR checks after webhook processing." />
        )}
      </section>
    </div>
  );
}

function TemplatesView({ repository }: { repository: Repository }) {
  const { data, loading, error, reload } = useApi<TemplateRecord[]>(`/repositories/${repository.id}/templates`, [repository.id]);
  const [editing, setEditing] = useState<TemplateRecord | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      templateName: String(form.get("templateName") ?? ""),
      triggerType: String(form.get("triggerType") ?? ""),
      templateContent: String(form.get("templateContent") ?? "")
    };

    if (editing) {
      await apiSend(`/repositories/${repository.id}/templates/${editing.id}`, "PUT", payload);
    } else {
      await apiSend(`/repositories/${repository.id}/templates`, "POST", payload);
    }

    setEditing(null);
    event.currentTarget.reset();
    await reload();
  }

  if (loading) return <PanelSkeleton title="Templates" />;
  if (error) return <InlineError message={error} onRetry={reload} />;

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <div className="grid gap-5">
        <ViewHeader title="Reply Templates" subtitle={repository.fullName} />
        <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-panel">
          {data?.length ? (
            <div className="divide-y divide-slate-100">
              {data.map((template) => (
                <div key={template.id} className="grid gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{template.templateName}</h3>
                      <p className="text-sm text-slate-500">{template.triggerType}</p>
                    </div>
                    <div className="flex gap-2">
                      <IconButton label="Edit template" onClick={() => setEditing(template)}>
                        <Settings size={17} />
                      </IconButton>
                      <IconButton
                        label="Delete template"
                        onClick={async () => {
                          await apiSend(`/repositories/${repository.id}/templates/${template.id}`, "DELETE");
                          await reload();
                        }}
                      >
                        <Trash2 size={17} />
                      </IconButton>
                    </div>
                  </div>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-3 text-sm text-slate-700">
                    {template.templateContent}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No templates yet" text="Create templates for missing bug info, duplicate issues, and PR checks." />
          )}
        </section>
      </div>

      <form key={editing?.id ?? "new"} onSubmit={submit} className="rounded border border-slate-200 bg-white p-5 shadow-panel">
        <h2 className="text-base font-semibold">{editing ? "Edit Template" : "New Template"}</h2>
        <label className="mt-4 block text-sm font-medium">
          Name
          <input
            name="templateName"
            defaultValue={editing?.templateName}
            required
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2 outline-none focus:border-pine"
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Trigger
          <input
            name="triggerType"
            defaultValue={editing?.triggerType}
            required
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2 outline-none focus:border-pine"
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Content
          <textarea
            name="templateContent"
            defaultValue={editing?.templateContent}
            required
            rows={9}
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2 outline-none focus:border-pine"
          />
        </label>
        <button className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-pine px-4 py-2 text-sm font-semibold text-white">
          <Save size={17} />
          Save Template
        </button>
      </form>
    </div>
  );
}

function useApi<T>(path: string, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setData(await apiGet<T>(path));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, deps);

  return { data, loading, error, reload };
}

function ViewHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-semibold">{title}</h2>
        <p className="text-sm text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function NavButton({ active, icon, children, onClick }: { active: boolean; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      className={`flex items-center gap-2 rounded px-3 py-2 text-left text-sm font-medium ${
        active ? "bg-pine text-white" : "text-slate-600 hover:bg-slate-100"
      }`}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

function IconButton({ label, children, onClick }: { label: string; children: React.ReactNode; onClick: () => void | Promise<void> }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: "pine" | "ink" | "coral" | "amberline" }) {
  const color = {
    pine: "text-pine",
    ink: "text-ink",
    coral: "text-coral",
    amberline: "text-amberline"
  }[tone];

  return (
    <section className="rounded border border-slate-200 bg-white p-5 shadow-panel">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-semibold ${color}`}>{value}</p>
    </section>
  );
}

function HealthItem({ label, value }: { label: string; value: number | string | null }) {
  return (
    <div className="rounded border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value ?? "Pending"}</p>
    </div>
  );
}

function ListPanel({ title, items, empty }: { title: string; items: IssueRecord[]; empty: string }) {
  return (
    <section className="rounded border border-slate-200 bg-white p-5 shadow-panel">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-4 grid gap-3">
        {items.length ? items.map((issue) => <IssueCompact key={issue.id} issue={issue} />) : <p className="text-sm text-slate-500">{empty}</p>}
      </div>
    </section>
  );
}

function IssueCompact({ issue }: { issue: IssueRecord }) {
  return (
    <a href={issue.githubUrl ?? "#"} className="rounded border border-slate-200 p-3 hover:border-pine">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">#{issue.number}</span>
        <span className="text-xs text-slate-500">{issue.priority}</span>
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-slate-700">{issue.title}</p>
    </a>
  );
}

function IssueRow({ issue }: { issue: IssueRecord }) {
  return (
    <article className="grid gap-3 p-4 md:grid-cols-[1fr_auto]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">#{issue.number}</span>
          <Badge>{issue.category}</Badge>
          <Badge>{issue.priority}</Badge>
          {issue.needsMoreInfo && <Badge tone="warn">needs reproduction</Badge>}
        </div>
        <h3 className="mt-2 font-semibold">{issue.title}</h3>
        <p className="mt-1 text-sm text-slate-500">
          {issue.status} · updated {new Date(issue.updatedAt).toLocaleDateString()}
        </p>
      </div>
      {issue.githubUrl && (
        <a className="inline-flex items-center gap-1 text-sm font-medium text-pine" href={issue.githubUrl}>
          GitHub <ExternalLink size={15} />
        </a>
      )}
    </article>
  );
}

function PullRequestRow({ pullRequest }: { pullRequest: PullRequestRecord }) {
  return (
    <article className="grid gap-3 p-4 md:grid-cols-[1fr_auto]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">#{pullRequest.number}</span>
          <Badge>{pullRequest.status}</Badge>
          <Badge tone={pullRequest.riskLevel === "HIGH" ? "danger" : pullRequest.riskLevel === "MEDIUM" ? "warn" : "ok"}>
            {pullRequest.riskLevel.toLowerCase()} risk
          </Badge>
        </div>
        <h3 className="mt-2 font-semibold">{pullRequest.title}</h3>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{pullRequest.reviewSummary ?? "No review notes yet."}</p>
      </div>
      {pullRequest.githubUrl && (
        <a className="inline-flex items-center gap-1 text-sm font-medium text-pine" href={pullRequest.githubUrl}>
          GitHub <ExternalLink size={15} />
        </a>
      )}
    </article>
  );
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "warn" | "danger" }) {
  const styles = {
    neutral: "bg-slate-100 text-slate-700",
    ok: "bg-emerald-50 text-pine",
    warn: "bg-amber-50 text-amberline",
    danger: "bg-red-50 text-coral"
  }[tone];

  return <span className={`rounded px-2 py-1 text-xs font-semibold ${styles}`}>{children}</span>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded border border-slate-200 bg-white p-8 text-center shadow-panel">
      <CheckCircle2 className="mx-auto text-pine" size={28} />
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{text}</p>
    </section>
  );
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="rounded border border-red-100 bg-red-50 p-5 text-coral">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={18} />
          <span className="text-sm font-medium">{message}</span>
        </div>
        <button className="rounded border border-red-200 px-3 py-1 text-sm font-semibold" onClick={onRetry}>
          Retry
        </button>
      </div>
    </section>
  );
}

function PanelSkeleton({ title }: { title: string }) {
  return (
    <section className="rounded border border-slate-200 bg-white p-5 shadow-panel">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-5 grid gap-3">
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <div className="h-10 animate-pulse rounded bg-slate-100" />
      </div>
    </section>
  );
}
