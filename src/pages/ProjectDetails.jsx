import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const formatDate = value => value ? new Date(value).toLocaleDateString() : "—";

function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      API.get(`/api/projects/${id}`, { ...authConfig(), signal: controller.signal }),
      API.get("/api/tasks", { ...authConfig(), params: { project: id, sort: "asc" }, signal: controller.signal })
    ])
      .then(([projectResponse, taskResponse]) => {
        setProject(projectResponse.data.data);
        setTasks(taskResponse.data.data);
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.message || "Unable to load project details.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  const deleteProject = async () => {
    if (!window.confirm(`Delete "${project.name}" and all tasks in this project?`)) return;
    try {
      await API.delete(`/api/projects/${project._id}`, authConfig());
      navigate("/projects", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to delete project.");
    }
  };

  if (loading) return <p className="py-12 text-center text-slate-500">Loading project...</p>;
  if (error && !project) return <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}<Link to="/projects" className="ml-3 font-semibold underline">Back to projects</Link></div>;
  if (!project) return null;

  const progress = project.progress?.percentage || 0;
  const canManage = String(project.createdBy) === String(user?._id);
  return (
    <main className="mx-auto max-w-6xl">
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <Link to="/projects" className="text-sm font-semibold text-indigo-700 hover:underline">← Back to projects</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">{project.projectId}</p><h1 className="mt-1 text-3xl font-bold text-slate-900">{project.name}</h1><p className="mt-2 max-w-3xl text-slate-600">{project.description || "No project description."}</p></div>
        <div className="flex gap-2">
          {canManage && <><button type="button" onClick={() => navigate("/projects", { state: { editProjectId: project._id } })} className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold">Edit Project</button><button type="button" onClick={deleteProject} className="rounded-lg border border-red-200 px-4 py-2.5 font-semibold text-red-700">Delete</button></>}
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Project Manager", project.manager?.name || "—"],
          ["Status", project.status === "Active" ? "In Progress" : project.status],
          ["Priority", project.priority],
          ["Created", formatDate(project.createdAt)],
          ["Start Date", formatDate(project.startDate)],
          ["Due Date", formatDate(project.endDate)],
          ["Team Members", project.teamMembers.length],
          ["Related Tasks", project.progress?.total || 0]
        ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-2 font-semibold text-slate-900">{value}</p></div>)}
      </div>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-2 flex justify-between text-sm font-semibold"><h2>Project Completion</h2><span>{progress}%</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} /></div>
        <p className="mt-2 text-sm text-slate-500">{project.progress?.completed || 0} of {project.progress?.total || 0} tasks completed</p>
      </section>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Selected Team Members</h2>
        {project.teamMembers.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {project.teamMembers.map(member => <article key={member._id} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{member.name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0"><p className="truncate font-semibold">{member.name}</p><p className="truncate text-xs text-slate-500">{member.designation || "Team member"} · {member.email}</p><p className="text-xs text-slate-500">Availability: {member.availability || "Not set"}</p></div>
          </article>)}
        </div> : <p className="text-sm text-slate-500">No team members allocated.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Related Tasks</h2><Link to="/my-task" className="text-sm font-semibold text-indigo-700">Open task list</Link></div>
        {tasks.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>{["Task", "Assigned To", "Due Date", "Priority", "Status"].map(title => <th key={title} className="px-3 py-3 font-semibold">{title}</th>)}</tr></thead>
            <tbody>{tasks.map(task => <tr key={task._id} className="border-t border-slate-100">
              <td className="px-3 py-3"><p className="font-semibold">{task.title}</p><p className="text-xs text-slate-500">{task.description || "No description"}</p></td>
              <td className="px-3 py-3">{task.assignee?.name || "Unassigned"}</td><td className="px-3 py-3">{formatDate(task.dueDate)}</td><td className="px-3 py-3">{task.priority}</td><td className="px-3 py-3">{task.status}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="py-6 text-center text-slate-500">No tasks are linked to this project yet.</p>}
      </section>
    </main>
  );
}

export default ProjectDetails;
