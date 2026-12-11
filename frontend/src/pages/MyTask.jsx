import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const statuses = ["Todo", "Pending", "In Progress", "Review", "Completed"];
const priorities = ["Low", "Medium", "High"];
const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const label = "mb-1 block text-sm font-medium text-slate-700";
const emptyForm = { title: "", project: "", description: "", assignee: "", startDate: "", dueDate: "", priority: "Medium", status: "Todo" };
const formatDate = value => value ? new Date(value).toLocaleDateString() : "—";

function MyTask() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [activity, setActivity] = useState([]);
  const [comment, setComment] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sort, setSort] = useState("asc");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const projectUrl = isAdmin ? "/api/projects?managed=true" : "/api/projects/myprojects";
    const requests = [API.get(projectUrl, { ...authConfig(), signal: controller.signal })];
    if (isAdmin) requests.push(API.get("/api/team", { ...authConfig(), signal: controller.signal }));
    Promise.all(requests)
      .then(([projectResponse, memberResponse]) => {
        setProjects(projectResponse.data.data);
        if (memberResponse) setMembers(memberResponse.data.data);
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load project data.");
      });
    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      API.get("/api/tasks", { ...authConfig(), params: { search, project: projectFilter, priority: priorityFilter, status: statusFilter, sort }, signal: controller.signal }),
      API.get("/api/tasks/stats", { ...authConfig(), signal: controller.signal })
    ])
      .then(([taskResponse, statsResponse]) => {
        setTasks(taskResponse.data.data);
        setStats(statsResponse.data.data);
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load tasks.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, projectFilter, priorityFilter, statusFilter, sort, refreshKey]);

  const selectedProject = useMemo(() => projects.find(project => project._id === form.project), [projects, form.project]);
  const assignedMembers = useMemo(() => {
    if (!selectedProject) return [];
    const ids = new Set(selectedProject.teamMembers.map(member => member._id));
    return members.filter(member => ids.has(member.user?._id));
  }, [members, selectedProject]);
  const refresh = () => setRefreshKey(value => value + 1);
  const change = event => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === "project" ? { assignee: "" } : {})
    }));
  };
  const closeForm = () => { setShowForm(false); setEditingId(null); setForm(emptyForm); };

  const saveTask = async event => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const payload = { ...form, startDate: form.startDate || undefined };
    try {
      const message = editingId ? "Task updated." : "Task created and assigned.";
      if (editingId) {
        await API.patch(`/api/tasks/${editingId}`, payload, authConfig());
      } else {
        await API.post("/api/tasks", payload, authConfig());
      }
      closeForm();
      navigate("/dashboard", { state: { successMessage: message } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save task.");
    }
  };

  const editTask = task => {
    setForm({
      title: task.title,
      project: task.project?._id || "",
      description: task.description || "",
      assignee: task.assignee?._id || "",
      startDate: task.startDate ? new Date(task.startDate).toISOString().slice(0, 10) : "",
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "",
      priority: task.priority,
      status: task.baseStatus || task.status
    });
    setEditingId(task._id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateStatus = async (task, status) => {
    setError("");
    setSuccess("");
    try {
      await API.patch(`/api/tasks/${task._id}`, { status }, authConfig());
      setSuccess(`Task status changed to ${status}.`);
      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update task status.");
    }
  };

  const deleteTask = async task => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await API.delete(`/api/tasks/${task._id}`, authConfig());
      setSuccess("Task deleted.");
      refresh();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to delete task.");
    }
  };

  const openDetails = async task => {
    setSelectedTask(task);
    setActivity([]);
    setComment("");
    setShowDetails(true);
    try {
      const response = await API.get(`/api/tasks/${task._id}/activity`, authConfig());
      setActivity(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load task updates.");
    }
  };

  const addComment = async event => {
    event.preventDefault();
    if (!selectedTask || !comment.trim()) return;
    try {
      await API.post(`/api/tasks/${selectedTask._id}/comments`, { message: comment }, authConfig());
      const response = await API.get(`/api/tasks/${selectedTask._id}/activity`, authConfig());
      setActivity(response.data.data);
      setComment("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to add progress update.");
    }
  };

  const statsCards = [
    ["My Tasks", stats?.total],
    ["Pending", stats?.pending],
    ["In Progress", stats?.inProgress],
    ["Review", stats?.review],
    ["Completed", stats?.completed],
    ["Overdue", stats?.overdue]
  ];

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{isAdmin ? "Tasks" : "My Tasks"}</h1>
          <p className="mt-1 text-slate-500">{isAdmin ? "Create work under a project and assign it to a team member." : "Your assigned work, progress, and deadlines."}</p>
        </div>
        {isAdmin && <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(value => !value); }} className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white">{showForm ? "Close Form" : "ADD NEW TASK"}</button>}
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {statsCards.map(([name, value]) => <div key={name} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{name}</p><p className="mt-2 text-2xl font-bold">{value ?? "—"}</p></div>)}
      </section>

      {showForm && isAdmin && <form onSubmit={saveTask} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-bold">{editingId ? "Edit Task" : "Create Task"}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div><label className={label} htmlFor="title">Task Name *</label><input id="title" name="title" className={field} maxLength={120} value={form.title} onChange={change} required /></div>
          <div><label className={label} htmlFor="project">Project *</label><select id="project" name="project" className={field} value={form.project} onChange={change} required><option value="">Select a project</option>{projects.map(project => <option value={project._id} key={project._id}>{project.name}</option>)}</select></div>
          <div><label className={label} htmlFor="assignee">Assigned To *</label><select id="assignee" name="assignee" className={field} value={form.assignee} onChange={change} required disabled={!form.project}><option value="">Select a team member</option>          {assignedMembers.map(member => <option value={member.user._id} key={member._id}>{member.user.name} · {member.user.designation}</option>)}</select></div>
          <div><label className={label} htmlFor="startDate">Start Date</label><input id="startDate" name="startDate" type="date" className={field} value={form.startDate} onChange={change} /></div>
          <div><label className={label} htmlFor="dueDate">Due Date *</label><input id="dueDate" name="dueDate" type="date" min={form.startDate || undefined} className={field} value={form.dueDate} onChange={change} required /></div>
          <div><label className={label} htmlFor="priority">Priority</label><select id="priority" name="priority" className={field} value={form.priority} onChange={change}>{priorities.map(value => <option key={value}>{value}</option>)}</select></div>
          <div><label className={label} htmlFor="status">Status</label><select id="status" name="status" className={field} value={form.status} onChange={change}>{statuses.map(value => <option key={value}>{value}</option>)}</select></div>
          <div className="md:col-span-2 lg:col-span-3"><label className={label} htmlFor="description">Short Description</label><textarea id="description" name="description" rows="2" maxLength={1000} className={field} value={form.description} onChange={change} /></div>
        </div>
        {!projects.length && <p className="mt-3 text-sm text-amber-700">Create a project before adding tasks.</p>}
        <div className="mt-5 flex gap-3"><button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white">{editingId ? "Save Changes" : "Save Task"}</button><button type="button" onClick={closeForm} className="rounded-lg border border-slate-300 px-5 py-2.5">Cancel</button></div>
      </form>}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input className={field} value={search} onChange={event => setSearch(event.target.value)} maxLength={100} placeholder="Search task, project, member..." aria-label="Search tasks" />
          <select className={field} value={projectFilter} onChange={event => setProjectFilter(event.target.value)} aria-label="Filter by project"><option value="All">All projects</option>{projects.map(project => <option key={project._id} value={project._id}>{project.name}</option>)}</select>
          <select className={field} value={priorityFilter} onChange={event => setPriorityFilter(event.target.value)} aria-label="Filter by priority"><option value="All">All priorities</option>{priorities.map(value => <option key={value}>{value}</option>)}</select>
          <select className={field} value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filter by status"><option value="All">All statuses</option>{[...statuses, "Overdue"].map(value => <option key={value}>{value}</option>)}</select>
          <select className={field} value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort by due date"><option value="asc">Due date: earliest first</option><option value="desc">Due date: latest first</option></select>
        </div>
        {loading ? <p className="py-8 text-center text-slate-500">Loading tasks...</p> :
          tasks.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>{["Task", "Project", "Assigned To", "Due Date", "Priority", "Status", "Actions"].map(heading => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
              <tbody>{tasks.map(task => (
                <tr className="border-t border-slate-100" key={task._id}>
                  <td className="px-3 py-3"><p className="font-semibold">{task.title}</p><p className="text-xs text-slate-500">{task.description || "No description"}</p></td>
                  <td className="px-3 py-3">{task.project?.name || "—"}</td>
                  <td className="px-3 py-3">{task.assignee?.name || "Unassigned"}</td>
                  <td className="px-3 py-3">{formatDate(task.dueDate)}</td>
                  <td className="px-3 py-3">{task.priority}</td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs ${task.status === "Completed" ? "bg-emerald-100 text-emerald-700" : task.status === "Overdue" ? "bg-red-100 text-red-700" : task.status === "In Progress" ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}`}>{task.status}</span></td>
                  <td className="px-3 py-3"><div className="flex items-center gap-3">
                    <button type="button" onClick={() => openDetails(task)} className="font-medium text-slate-700 hover:underline">Details</button>
                    {isAdmin ? <><button type="button" onClick={() => editTask(task)} className="font-medium text-indigo-700 hover:underline">Edit</button><button type="button" onClick={() => deleteTask(task)} className="font-medium text-red-600 hover:underline">Delete</button></> :
                      <select className="rounded border border-slate-300 p-1 text-xs" aria-label={`Update status for ${task.title}`} value={task.baseStatus || task.status} onChange={event => updateStatus(task, event.target.value)}>{statuses.map(value => <option key={value}>{value}</option>)}</select>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div> : <p className="py-8 text-center text-slate-500">No tasks found.</p>}
      </section>

      {showDetails && selectedTask && <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-label="Task details">
        <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
          <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-semibold uppercase text-indigo-600">{selectedTask.taskId}</p><h2 className="text-xl font-bold">{selectedTask.title}</h2></div><button type="button" onClick={() => setShowDetails(false)} className="rounded border px-3 py-1">Close</button></div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Project", selectedTask.project?.name],
              ["Assigned To", selectedTask.assignee?.name || "Unassigned"],
              ["Created By", selectedTask.createdBy?.name],
              ["Start Date", formatDate(selectedTask.startDate)],
              ["Due Date", formatDate(selectedTask.dueDate)],
              ["Priority", selectedTask.priority],
              ["Status", selectedTask.status],
              ["Description", selectedTask.description || "—"]
            ].map(([title, value]) => <div key={title}><dt className="text-xs font-semibold uppercase text-slate-500">{title}</dt><dd className="mt-1 text-sm">{value}</dd></div>)}
          </dl>
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h3 className="font-semibold">Activity & Progress Updates</h3>
            <div className="my-3 max-h-48 space-y-3 overflow-y-auto">
              {activity.length ? activity.map(item => <article key={item._id} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-indigo-600">{item.type.replaceAll("-", " ")}</p><p className="mt-1 text-sm">{item.message}</p><p className="mt-1 text-xs text-slate-500">{item.user?.name} · {formatDate(item.createdAt)}</p></article>) : <p className="text-sm text-slate-500">No updates yet.</p>}
            </div>
            <form onSubmit={addComment} className="flex gap-2"><input className={field} value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} placeholder="Add a progress update..." aria-label="Progress update" /><button type="submit" className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Post</button></form>
          </div>
        </section>
      </div>}
    </main>
  );
}

export default MyTask;
