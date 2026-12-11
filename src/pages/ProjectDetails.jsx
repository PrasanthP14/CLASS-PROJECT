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
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState("");
  const [taskForm, setTaskForm] = useState({ title: "", description: "", assignee: "", startDate: "", dueDate: "", priority: "Medium", status: "Todo" });
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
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
        if (projectResponse.data.data.team) {
          API.get(`/api/teams/projects/${id}/discussion`, { ...authConfig(), signal: controller.signal })
            .then(response => setComments(response.data.data))
            .catch(requestError => {
              if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load project discussion.");
            });
        }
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

  const createTask = async event => {
    event.preventDefault();
    setError("");
    setSavingTask(true);
    try {
      await API.post("/api/tasks", { ...taskForm, project: id }, authConfig());
      const response = await API.get("/api/tasks", { ...authConfig(), params: { project: id, sort: "asc" } });
      setTasks(response.data.data);
      setTaskForm({ title: "", description: "", assignee: "", startDate: "", dueDate: "", priority: "Medium", status: "Todo" });
      setShowTaskForm(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to create task.");
    } finally {
      setSavingTask(false);
    }
  };

  const postComment = async event => {
    event.preventDefault();
    if (!comment.trim()) return;
    setError("");
    try {
      const response = await API.post(`/api/teams/projects/${id}/discussion`, { message: comment }, authConfig());
      setComments(current => [...current, response.data.data]);
      setComment("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to post to the project discussion.");
    }
  };

  if (loading) return <p className="py-12 text-center text-slate-500">Loading project...</p>;
  if (error && !project) return <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}<Link to="/projects" className="ml-3 font-semibold underline">Back to projects</Link></div>;
  if (!project) return null;

  const progress = project.progress?.percentage || 0;
  const canEditProject = user?.role === "admin" || String(project.createdBy) === String(user?._id);
  const canManageTasks = canEditProject || String(project.manager?._id) === String(user?._id);
  return (
    <main className="mx-auto max-w-6xl">
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <Link to="/projects" className="text-sm font-semibold text-indigo-700 hover:underline">← Back to projects</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">{project.projectId}</p><h1 className="mt-1 text-3xl font-bold text-slate-900">{project.name}</h1><p className="mt-2 max-w-3xl text-slate-600">{project.description || "No project description."}</p></div>
        <div className="flex gap-2">
          {canEditProject && <><button type="button" onClick={() => navigate("/projects", { state: { editProjectId: project._id } })} className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold">Edit Project</button><button type="button" onClick={deleteProject} className="rounded-lg border border-red-200 px-4 py-2.5 font-semibold text-red-700">Delete</button></>}
          {canManageTasks && <button type="button" onClick={() => setShowTaskForm(value => !value)} className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white">{showTaskForm ? "Close task form" : "+ Create task"}</button>}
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

      {showTaskForm && canManageTasks && <form onSubmit={createTask} className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Create and assign a task</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskTitle">Task title *</label><input id="detailTaskTitle" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={120} value={taskForm.title} onChange={event => setTaskForm(current => ({ ...current, title: event.target.value }))} required /></div>
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskAssignee">Assign to *</label><select id="detailTaskAssignee" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.assignee} onChange={event => setTaskForm(current => ({ ...current, assignee: event.target.value }))} required><option value="">Select a project member</option>{project.teamMembers.map(member => <option key={member._id} value={member._id}>{member.name} · {member.designation || "Member"}</option>)}</select></div>
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskPriority">Priority</label><select id="detailTaskPriority" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.priority} onChange={event => setTaskForm(current => ({ ...current, priority: event.target.value }))}>{["Low", "Medium", "High"].map(value => <option key={value}>{value}</option>)}</select></div>
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskStart">Start date</label><input id="detailTaskStart" type="date" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.startDate} onChange={event => setTaskForm(current => ({ ...current, startDate: event.target.value }))} /></div>
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskDue">Due date *</label><input id="detailTaskDue" type="date" min={taskForm.startDate || undefined} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.dueDate} onChange={event => setTaskForm(current => ({ ...current, dueDate: event.target.value }))} required /></div>
          <div><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskStatus">Status</label><select id="detailTaskStatus" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.status} onChange={event => setTaskForm(current => ({ ...current, status: event.target.value }))}>{["Todo", "In Progress", "Review", "Completed"].map(value => <option key={value}>{value}</option>)}</select></div>
          <div className="md:col-span-2 lg:col-span-3"><label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="detailTaskDescription">Description</label><textarea id="detailTaskDescription" rows="2" maxLength={1000} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={taskForm.description} onChange={event => setTaskForm(current => ({ ...current, description: event.target.value }))} /></div>
        </div>
        <button disabled={savingTask} type="submit" className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{savingTask ? "Creating..." : "Create task"}</button>
      </form>}

      {project.team && <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Project discussion</h2>
        <div className="mb-4 max-h-72 space-y-3 overflow-y-auto">
          {comments.length ? comments.map(item => <article key={item._id} className="rounded-lg bg-slate-50 p-3"><p className="text-sm">{item.message}</p><p className="mt-1 text-xs text-slate-500">{item.user?.name} · {new Date(item.createdAt).toLocaleString()}</p></article>) : <p className="text-sm text-slate-500">No discussion messages yet.</p>}
        </div>
        <form onSubmit={postComment} className="flex flex-col gap-2 sm:flex-row"><input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} placeholder="Write a project update..." required /><button type="submit" className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Post update</button></form>
      </section>}
    </main>
  );
}

export default ProjectDetails;
