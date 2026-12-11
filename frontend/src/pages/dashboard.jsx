import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const formatDate = value => value ? new Date(value).toLocaleDateString() : "—";

function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [teams, setTeams] = useState([]);
  const [error, setError] = useState("");
  const [success] = useState(() => location.state?.successMessage || "");

  useEffect(() => {
    if (location.state?.successMessage) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/dashboard/summary", { ...authConfig(), signal: controller.signal })
      .then(response => setSummary(response.data.data))
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load your dashboard.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/teams", { ...authConfig(), signal: controller.signal })
      .then(response => setTeams(response.data.data))
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.message || "Unable to load your teams.");
        }
      });
    return () => controller.abort();
  }, []);

  const stats = summary?.stats;
  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Your workspace</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Welcome to Project</h1>
        <p className="mt-1 text-slate-500">Here’s your current project and task overview.</p>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-700">{success}</p>}
      {!summary && !error ? <p className="py-12 text-center text-slate-500">Loading your dashboard...</p> : (
        <>
          <section className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {[
              ["My Projects", stats?.totalProjects],
              ["My Tasks", stats?.totalTasks],
              ["Pending Tasks", stats?.pendingTasks],
              ["In Progress", stats?.inProgressTasks],
              ["Completed", stats?.completedTasks],
              ["Overdue", stats?.overdueTasks],
              ["My Progress", `${stats?.completionPercentage ?? 0}%`]
            ].map(([label, value]) => <div className={card} key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{value ?? "—"}</p></div>)}
          </section>
          <section className={`${card} mb-6`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">My Projects</h2>
              <Link to="/projects" className="text-sm font-semibold text-indigo-700">View all</Link>
            </div>
            {summary.projects?.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {summary.projects.map(project => <article key={project._id} className="rounded-lg border border-slate-100 p-4">
                  <div className="flex items-start justify-between gap-2"><Link to={`/projects/${project._id}`} className="font-semibold hover:text-indigo-700">{project.name}</Link><span className="rounded-full bg-indigo-50 px-2 py-1 text-xs text-indigo-700">{project.status === "Active" ? "In Progress" : project.status}</span></div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-indigo-600" style={{ width: `${project.progress}%` }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{project.progress}% complete · due {formatDate(project.endDate)}</p>
                </article>)}
              </div>
            ) : <p className="text-sm text-slate-500">No projects have been assigned to you.</p>}
          </section>
          <section className={`${card} mb-6`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">My Teams</h2><Link to="/teams" className="text-sm font-semibold text-indigo-700">View all</Link></div>
            {teams.length ? <div className="grid gap-3 md:grid-cols-2">{teams.slice(0, 4).map(team => <Link key={team._id} to={`/teams/${team._id}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-4 hover:border-indigo-200">
              <div><p className="font-semibold">{team.name}</p><p className="mt-1 text-xs text-slate-500">{team.members?.length || 0} members · Leader: {team.leader?.name || "—"}</p></div>
              <span className="text-sm font-semibold text-indigo-700">Open →</span>
            </Link>)}</div> : <p className="text-sm text-slate-500">You have not been added to a team yet.</p>}
          </section>
          <section className={`${card} mb-6`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">My Tasks</h2>
              <Link to="/my-task" className="text-sm font-semibold text-indigo-700">View all</Link>
            </div>
            {summary.recentTasks?.length ? <div className="divide-y divide-slate-100">
              {summary.recentTasks.map(task => <article key={task._id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div><p className="font-medium">{task.title}</p><p className="text-xs text-slate-500">{task.project?.name} · Due {formatDate(task.dueDate)}</p></div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{task.status}</span>
              </article>)}
            </div> : <p className="text-sm text-slate-500">No tasks assigned yet.</p>}
          </section>
          <section className={card}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Upcoming Deadlines</h2>
              <Link to="/my-task" className="text-sm font-semibold text-indigo-700">Open my tasks</Link>
            </div>
            {summary.upcomingDeadlines?.length ? summary.upcomingDeadlines.map(task => (
              <div key={task._id} className="flex justify-between gap-3 border-t border-slate-100 py-3">
                <div><p className="font-medium">{task.title}</p><p className="text-xs text-slate-500">{task.project?.name}</p></div>
                <p className="text-sm text-slate-600">{formatDate(task.dueDate)}</p>
              </div>
            )) : <p className="text-sm text-slate-500">No upcoming deadlines.</p>}
          </section>
          <section className={`${card} mt-6`}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Recent Notifications</h2><Link to="/notifications" className="text-sm font-semibold text-indigo-700">View all</Link></div>
            {summary.recentNotifications?.length ? summary.recentNotifications.map(item => <p key={item._id} className="border-t border-slate-100 py-3 text-sm">{item.message}</p>) : <p className="text-sm text-slate-500">No notifications yet.</p>}
          </section>
        </>
      )}
    </main>
  );
}

export default Dashboard;
