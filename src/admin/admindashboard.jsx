import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const date = value => value ? new Date(value).toLocaleDateString() : "—";

function AdminDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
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
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.message || "Unable to load dashboard.");
        }
      });
    return () => controller.abort();
  }, []);

  const stats = summary?.stats;
  const cards = [
    ["Total Projects", stats?.totalProjects],
    ["Active Projects", stats?.activeProjects],
    ["Completed Projects", stats?.completedProjects],
    ["Team Members", stats?.totalTeamMembers],
    ["Total Tasks", stats?.totalTasks],
    ["Pending Tasks", stats?.pendingTasks],
    ["In Progress", stats?.inProgressTasks],
    ["Completed Tasks", stats?.completedTasks],
    ["Overdue Tasks", stats?.overdueTasks]
  ];

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Administrator</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Welcome to Project</h1>
          <p className="mt-1 text-slate-500">A live overview of projects, tasks, and team workload.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/teams" className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold">Create Team</Link>
          <Link to="/projects" state={{ showCreateProject: true }} className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white">Add New Project</Link>
          <Link to="/my-task" className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold">Assign Task</Link>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-700">{success}</p>}
      {!summary && !error ? <p className="py-12 text-center text-slate-500">Loading dashboard...</p> : (
        <>
          <section className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Workspace statistics">
            {cards.map(([label, value]) => (
              <div className={card} key={label}>
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900">{value ?? "—"}</p>
              </div>
            ))}
          </section>
          <div className="grid gap-5 xl:grid-cols-2">
            <section className={card}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Recent Projects</h2>
                <Link to="/projects" className="text-sm font-semibold text-indigo-700">View projects</Link>
              </div>
              {summary.projects?.length ? summary.projects.map(project => (
                <div key={project._id} className="mb-4 last:mb-0">
                  <div className="mb-1 flex justify-between text-sm"><Link to={`/projects/${project._id}`} className="font-medium hover:text-indigo-700">{project.name}</Link><span>{project.progress}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${project.progress}%` }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{project.status === "Active" ? "In Progress" : project.status} · due {date(project.endDate)}</p>
                </div>
              )) : <p className="text-sm text-slate-500">No projects yet.</p>}
            </section>
            <section className={card}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Team Workload</h2>
                <Link to="/team" className="text-sm font-semibold text-indigo-700">Manage team</Link>
              </div>
              {summary.teamWorkload?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-500"><tr><th className="pb-2">Member</th><th className="pb-2">Role</th><th className="pb-2">Tasks</th></tr></thead>
                    <tbody>{summary.teamWorkload.map(member => (
                      <tr key={member.user?._id} className="border-t border-slate-100">
                        <td className="py-2 font-medium">{member.user?.name}</td>
                        <td className="py-2 text-slate-500">{member.designation}</td>
                        <td className="py-2">{member.completedCount}/{member.taskCount} completed</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-slate-500">Add team members to monitor workload.</p>}
            </section>
            <section className={card}>
              <h2 className="mb-4 text-lg font-bold">Recent Activity</h2>
              {summary.recentActivities?.length ? <div className="space-y-3">
                {summary.recentActivities.map(activity => <article key={activity._id} className="border-b border-slate-100 pb-3 last:border-0">
                  <p className="text-sm">{activity.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{activity.user?.name} · {activity.task?.title} · {activity.task?.project?.name}</p>
                  <p className="text-xs text-slate-400">{new Date(activity.createdAt).toLocaleString()}</p>
                </article>)}
              </div> : <p className="text-sm text-slate-500">No recent activity yet.</p>}
            </section>
            <section className={card}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Recent Tasks</h2>
                <Link to="/my-task" className="text-sm font-semibold text-indigo-700">View tasks</Link>
              </div>
              {summary.recentTasks?.length ? <div className="divide-y divide-slate-100">
                {summary.recentTasks.map(task => <article key={task._id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div><p className="font-medium">{task.title}</p><p className="text-xs text-slate-500">{task.project?.name} · {task.assignee?.name || "Unassigned"}</p></div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{task.status}</span>
                </article>)}
              </div> : <p className="text-sm text-slate-500">No tasks yet.</p>}
            </section>
            <section className={`${card} xl:col-span-2`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">Upcoming Deadlines</h2>
                <Link to="/my-task" className="text-sm font-semibold text-indigo-700">View tasks</Link>
              </div>
              {summary.upcomingDeadlines?.length ? (
                <div className="divide-y divide-slate-100">
                  {summary.upcomingDeadlines.map(task => (
                    <div className="flex flex-wrap justify-between gap-2 py-3" key={task._id}>
                      <div><p className="font-medium">{task.title}</p><p className="text-xs text-slate-500">{task.project?.name} · {task.assignee?.name}</p></div>
                      <p className="text-sm text-slate-600">{date(task.dueDate)}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-500">No upcoming deadlines.</p>}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

export default AdminDashboard;
