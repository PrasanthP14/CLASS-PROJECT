import { useEffect, useState } from "react";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

function Reports() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    API.get("/api/dashboard/summary", authConfig())
      .then(response => setSummary(response.data.data))
      .catch(requestError => setError(requestError.response?.data?.message || "Unable to load reports."));
  }, []);

  return (
    <main className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-bold text-slate-900">Reports</h1>
      <p className="mb-6 mt-1 text-slate-500">Live project completion and team workload from MongoDB.</p>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {!summary ? <p className="py-8 text-slate-500">Loading reports...</p> : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-5 text-lg font-bold">Project Completion</h2>
            {summary.projects.length ? summary.projects.map(project => (
              <div key={project._id} className="mb-5 last:mb-0">
                <div className="mb-1 flex justify-between text-sm"><span>{project.name}</span><span>{project.progress}%</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${project.progress}%` }} /></div>
                <p className="mt-1 text-xs text-slate-500">{project.status}</p>
              </div>
            )) : <p className="text-sm text-slate-500">No project data is available.</p>}
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-5 text-lg font-bold">Team Workload</h2>
            {summary.teamWorkload.length ? summary.teamWorkload.map(member => (
              <div key={member.user?._id} className="mb-4 last:mb-0">
                <div className="mb-1 flex justify-between text-sm"><span>{member.user?.name} · {member.designation}</span><span>{member.taskCount} tasks</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${member.taskCount ? Math.round(member.completedCount / member.taskCount * 100) : 0}%` }} /></div>
                <p className="mt-1 text-xs text-slate-500">{member.completedCount} completed</p>
              </div>
            )) : <p className="text-sm text-slate-500">No team workload is available.</p>}
          </section>
        </div>
      )}
    </main>
  );
}

export default Reports;
