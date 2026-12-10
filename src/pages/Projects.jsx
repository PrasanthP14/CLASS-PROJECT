import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const statuses = ["Planning", "In Progress", "Active", "On Hold", "Completed", "Cancelled"];
const priorities = ["Low", "Medium", "High"];
const emptyForm = { name: "", description: "", manager: "", teamMembers: [], startDate: "", endDate: "", priority: "Medium", status: "Planning" };
const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const label = "mb-1 block text-sm font-medium text-slate-700";
const formatDate = value => value ? new Date(value).toLocaleDateString() : "—";

function Projects() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedEditId = location.state?.editProjectId;
  const requestedCreate = location.state?.showCreateProject === true;
  const isAdmin = user?.role === "admin";
  const projectEndpoint = isAdmin ? "/api/projects" : "/api/projects/myprojects";
  const newForm = useMemo(() => ({
    ...emptyForm,
    manager: user?._id || "",
    teamMembers: isAdmin || !user?._id ? [] : [user._id]
  }), [isAdmin, user]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(newForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("recent");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const requests = [API.get(projectEndpoint, authConfig())];
      if (isAdmin) requests.push(API.get("/api/team", authConfig()));
      const results = await Promise.allSettled(requests);
      if (results[0].status === "rejected") {
        setError(results[0].reason.response?.data?.message || "Unable to load projects.");
        return;
      }
      setProjects(results[0].value.data.data);
      if (isAdmin) {
        if (results[1].status === "fulfilled") {
          setMembers(results[1].value.data.data);
        } else {
          setError(results[1].reason.response?.data?.message || "Unable to load team members.");
        }
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load projects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const requests = [API.get(projectEndpoint, { ...authConfig(), signal: controller.signal })];
    if (isAdmin) requests.push(API.get("/api/team", { ...authConfig(), signal: controller.signal }));
    Promise.allSettled(requests)
      .then(results => {
        if (controller.signal.aborted) return;
        if (results[0].status === "rejected") throw results[0].reason;
        const projectList = results[0].value.data.data;
        setProjects(projectList);
        if (isAdmin) {
          if (results[1].status === "fulfilled") {
            setMembers(results[1].value.data.data);
          } else if (results[1].reason.code !== "ERR_CANCELED") {
            setError(results[1].reason.response?.data?.message || "Unable to load team members.");
          }
        }
        if (isAdmin && requestedCreate) {
          setForm(newForm);
          setEditingId(null);
          setShowForm(true);
          navigate("/projects", { replace: true, state: null });
        } else {
          const selected = isAdmin && requestedEditId
            ? projectList.find(project => project._id === requestedEditId)
            : null;
          if (selected) {
            setForm({
              name: selected.name,
              description: selected.description || "",
              manager: selected.manager?._id || user?._id || "",
              teamMembers: selected.teamMembers.map(member => member._id),
              startDate: selected.startDate ? new Date(selected.startDate).toISOString().slice(0, 10) : "",
              endDate: selected.endDate ? new Date(selected.endDate).toISOString().slice(0, 10) : "",
              priority: selected.priority,
              status: selected.status
            });
            setEditingId(selected._id);
            setShowForm(true);
            navigate("/projects", { replace: true, state: null });
          }
        }
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.message || "Unable to load projects.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [isAdmin, requestedEditId, requestedCreate, navigate, newForm, projectEndpoint, user?._id]);

  const visibleProjects = useMemo(() => projects
    .filter(project =>
      `${project.name} ${project.projectId} ${project.status}`.toLowerCase().includes(search.toLowerCase()) &&
      (statusFilter === "All" || project.status === statusFilter ||
        (statusFilter === "In Progress" && project.status === "Active"))
    )
    .sort((left, right) => sortOrder === "recent"
      ? new Date(right.createdAt) - new Date(left.createdAt)
      : sortOrder === "end-desc"
        ? new Date(right.endDate) - new Date(left.endDate)
        : new Date(left.endDate) - new Date(right.endDate)),
  [projects, search, statusFilter, sortOrder]);

  const change = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const toggleMember = id => setForm(current => ({
    ...current,
    teamMembers: current.teamMembers.includes(id)
      ? current.teamMembers.filter(memberId => memberId !== id)
      : [...current.teamMembers, id]
  }));
  const resetForm = () => {
    setForm(newForm);
    setEditingId(null);
    setShowForm(false);
  };

  const saveProject = async event => {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const message = editingId ? "Project updated." : "Project created.";
      if (editingId) {
        await API.put(`/api/projects/${editingId}`, form, authConfig());
      } else {
        await API.post("/api/projects/create", form, authConfig());
      }
      await loadData(true);
      resetForm();
      navigate("/dashboard", { state: { successMessage: message } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save project.");
    } finally {
      setSaving(false);
    }
  };

  const editProject = project => {
    setForm({
      name: project.name,
      description: project.description || "",
      manager: project.manager?._id || user?._id || "",
      teamMembers: project.teamMembers.map(member => member._id),
      startDate: project.startDate ? new Date(project.startDate).toISOString().slice(0, 10) : "",
      endDate: project.endDate ? new Date(project.endDate).toISOString().slice(0, 10) : "",
      priority: project.priority,
      status: project.status
    });
    setEditingId(project._id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProject = async project => {
    if (!window.confirm(`Delete "${project.name}" and all tasks in this project?`)) return;
    setError("");
    setSuccess("");
    try {
      await API.delete(`/api/projects/${project._id}`, authConfig());
      setSuccess("Project and its tasks deleted.");
      await loadData(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to delete project.");
    }
  };

  const projectStatus = status => ({
    Planning: "bg-slate-100 text-slate-700",
    "In Progress": "bg-blue-100 text-blue-700",
    Active: "bg-blue-100 text-blue-700",
    "On Hold": "bg-amber-100 text-amber-700",
    Completed: "bg-emerald-100 text-emerald-700",
    Cancelled: "bg-red-100 text-red-700"
  }[status] || "bg-slate-100 text-slate-700");
  const selectedMembers = isAdmin
    ? members.filter(member => form.teamMembers.includes(member.user?._id))
    : user?._id && form.teamMembers.includes(user._id)
      ? [{ _id: user._id, user: { ...user, designation: user.designation || "Project Owner" } }]
      : [];

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{isAdmin ? "Projects" : "My Projects"}</h1>
          <p className="mt-1 text-slate-500">{isAdmin ? "Plan projects, allocate team members, and track progress." : "Projects allocated to you and your team."}</p>
        </div>
        <button type="button" onClick={() => { setForm(newForm); setEditingId(null); setShowForm(value => !value); }} className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">{showForm ? "Close Form" : "+ Create Project"}</button>
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}

      {showForm && (
        <form onSubmit={saveProject} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-xl font-bold">{editingId ? "Edit Project" : "Create Project"}</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div><label className={label} htmlFor="name">Project Name *</label><input id="name" name="name" value={form.name} onChange={change} maxLength={120} className={field} required /></div>
            {isAdmin ? <div><label className={label} htmlFor="manager">Project Manager</label>
              <select id="manager" name="manager" value={form.manager} onChange={change} className={field}>
                <option value={user?._id || ""}>You (Admin)</option>
                {members.map(member => <option key={member.user._id} value={member.user._id}>{member.user.name}</option>)}
              </select>
            </div> : <div><p className={label}>Project Manager</p><p className={`${field} bg-slate-50`}>{user?.name || "You"}</p></div>}
            <div><label className={label} htmlFor="priority">Priority</label><select id="priority" name="priority" value={form.priority} onChange={change} className={field}>{priorities.map(value => <option key={value}>{value}</option>)}</select></div>
            <div><label className={label} htmlFor="startDate">Start Date *</label><input id="startDate" type="date" name="startDate" value={form.startDate} onChange={change} className={field} required /></div>
            <div><label className={label} htmlFor="endDate">Due Date *</label><input id="endDate" type="date" name="endDate" min={form.startDate || undefined} value={form.endDate} onChange={change} className={field} required /></div>
            <div><label className={label} htmlFor="status">Project Status</label><select id="status" name="status" value={form.status} onChange={change} className={field}>{statuses.map(value => <option key={value}>{value}</option>)}</select></div>
            <div className="md:col-span-2 lg:col-span-3"><label className={label} htmlFor="description">Description</label><textarea id="description" name="description" rows="2" maxLength={2000} value={form.description} onChange={change} className={field} /></div>
            <fieldset className="md:col-span-2 lg:col-span-3">
              <legend className={label}>Assigned Team Members</legend>
              {isAdmin && members.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {members.map(member => <label key={member._id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                  <input type="checkbox" checked={form.teamMembers.includes(member.user._id)} onChange={() => toggleMember(member.user._id)} />
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{member.user.name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase()}</span>
                  <span>{member.user.name}<span className="block text-xs text-slate-500">{member.user.designation} · {member.user.email}</span><span className="block text-xs text-slate-500">{member.user.availability} · {member.projectCount} projects</span></span>
                </label>)}
              </div> : isAdmin ? <p className="text-sm text-slate-500">Add team members before allocating a project.</p> :
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                  <input type="checkbox" checked={form.teamMembers.includes(user?._id)} onChange={() => user?._id && toggleMember(user._id)} />
                  <span>{user?.name || "Current user"} <span className="text-xs text-slate-500">(You)</span></span>
                </label>}
              {selectedMembers.length > 0 && <div className="mt-3">
                <p className="mb-2 text-sm font-medium text-slate-700">Selected members</p>
                <div className="flex flex-wrap gap-2">
                  {selectedMembers.map(member => <span key={member._id} className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-sm text-indigo-800">
                    {member.user.name}
                    <button type="button" onClick={() => toggleMember(member.user._id)} aria-label={`Remove ${member.user.name}`} className="font-bold hover:text-red-700">×</button>
                  </span>)}
                </div>
              </div>}
            </fieldset>
          </div>
          <div className="mt-5 flex gap-3"><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Project"}</button><button type="button" disabled={saving} onClick={resetForm} className="rounded-lg border border-slate-300 px-5 py-2.5 disabled:opacity-60">Cancel</button></div>
        </form>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap justify-between gap-3">
          <h2 className="text-lg font-bold">Project List <span className="ml-1 text-sm font-normal text-slate-500">({visibleProjects.length})</span></h2>
          <div className="flex flex-wrap gap-2">
            <input className={`${field} max-w-sm`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Search projects..." aria-label="Search projects" />
            <select className={`${field} max-w-xs`} value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filter by project status"><option value="All">All statuses</option>{statuses.map(value => <option key={value}>{value}</option>)}</select>
            <select className={`${field} max-w-xs`} value={sortOrder} onChange={event => setSortOrder(event.target.value)} aria-label="Sort projects"><option value="recent">Recently created</option><option value="end-asc">End date: soonest</option><option value="end-desc">End date: latest</option></select>
          </div>
        </div>
        {loading ? <p className="py-8 text-center text-slate-500">Loading projects...</p> :
          visibleProjects.length ? <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {visibleProjects.map(project => <article key={project._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div><Link to={`/projects/${project._id}`} className="text-lg font-bold text-slate-900 hover:text-indigo-700">{project.name}</Link><p className="mt-1 text-xs text-slate-500">{project.projectId}</p></div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${projectStatus(project.status)}`}>{project.status === "Active" ? "In Progress" : project.status}</span>
              </div>
              <p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-600">{project.description || "No project description."}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-slate-500">Project Manager</p><p className="font-medium">{project.manager?.name || "—"}</p></div>
                <div><p className="text-xs text-slate-500">Dates</p><p className="font-medium">{formatDate(project.startDate)} – {formatDate(project.endDate)}</p></div>
                <div><p className="text-xs text-slate-500">Priority</p><p className="font-medium">{project.priority}</p></div>
                <div><p className="text-xs text-slate-500">Created</p><p className="font-medium">{formatDate(project.createdAt)}</p></div>
              </div>
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Team Members ({project.teamMembers.length})</p>
                <div className="flex flex-wrap gap-2">
                  {project.teamMembers.length ? project.teamMembers.map(member => <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700" key={member._id}>{member.name} · {member.designation}</span>) : <span className="text-xs text-slate-500">No members allocated</span>}
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs"><span>Progress · {project.progress?.completed || 0}/{project.progress?.total || 0} tasks</span><span>{project.progress?.percentage || 0}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${project.progress?.percentage || 0}%` }} /></div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <Link to={`/projects/${project._id}`} className="text-sm font-semibold text-indigo-700 hover:underline">View details</Link>
                {String(project.createdBy) === String(user?._id) && <div className="flex gap-3"><button type="button" onClick={() => editProject(project)} className="text-sm font-medium text-slate-600 hover:underline">Edit</button><button type="button" onClick={() => deleteProject(project)} className="text-sm font-medium text-red-600 hover:underline">Delete</button></div>}
              </div>
            </article>)}
          </div> : <p className="py-8 text-center text-slate-500">No projects found.</p>}
      </section>
    </main>
  );
}

export default Projects;
