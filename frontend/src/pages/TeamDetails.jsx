import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const label = "mb-1 block text-sm font-medium text-slate-700";
const initials = name => (name || "?").split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
const formatDate = value => value ? new Date(value).toLocaleDateString() : "—";
const emptyProject = { name: "", description: "", manager: "", startDate: "", endDate: "", priority: "Medium", status: "Planning" };

function TeamDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [detail, setDetail] = useState(null);
  const [roster, setRoster] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [addMemberId, setAddMemberId] = useState("");
  const [addMemberRole, setAddMemberRole] = useState("Member");
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [announcement, setAnnouncement] = useState("");
  const [teamForm, setTeamForm] = useState({ name: "", description: "", logo: "", status: "Active" });
  const [editingTeam, setEditingTeam] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTeam = async signal => {
    const response = await API.get(`/api/teams/${id}`, { ...authConfig(), signal });
    setDetail(response.data.data);
    setTeamForm({
      name: response.data.data.team.name,
      description: response.data.data.team.description || "",
      logo: response.data.data.team.logo || "",
      status: response.data.data.team.status || "Active"
    });
    setProjectForm(current => ({ ...current, manager: response.data.data.team.leader?._id || "" }));
  };

  useEffect(() => {
    const controller = new AbortController();
    const requests = [
      API.get(`/api/teams/${id}`, { ...authConfig(), signal: controller.signal })
    ];
    if (isAdmin) requests.push(API.get("/api/team", { ...authConfig(), signal: controller.signal }));
    Promise.all(requests)
      .then(([teamResponse, rosterResponse]) => {
        const data = teamResponse.data.data;
        setDetail(data);
        setTeamForm({ name: data.team.name, description: data.team.description || "", logo: data.team.logo || "", status: data.team.status || "Active" });
        setProjectForm(current => ({ ...current, manager: data.team.leader?._id || "" }));
        if (rosterResponse) setRoster(rosterResponse.data.data.filter(member => member.user));
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load team details.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, isAdmin]);

  const team = detail?.team;
  const members = useMemo(() => (team?.members || []).filter(member =>
    `${member.user?.name || ""} ${member.user?.email || ""} ${member.role || ""}`.toLowerCase().includes(memberSearch.toLowerCase())
  ), [team, memberSearch]);
  const availableMembers = roster.filter(member =>
    member.user && !team?.members.some(item => String(item.user?._id) === String(member.user._id))
  );
  const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

  const refresh = async message => {
    await loadTeam();
    if (message) setSuccess(message);
  };

  const saveTeam = async event => {
    event.preventDefault();
    setError("");
    try {
      await API.patch(`/api/teams/${id}`, teamForm, authConfig());
      await refresh("Team information updated.");
      setEditingTeam(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update team.");
    }
  };

  const addMember = async event => {
    event.preventDefault();
    if (!addMemberId) return;
    setError("");
    try {
      await API.post(`/api/teams/${id}/members`, { userId: addMemberId, role: addMemberRole }, authConfig());
      setAddMemberId("");
      setAddMemberRole("Member");
      await refresh("Member added to the team.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to add member.");
    }
  };

  const removeMember = async member => {
    if (!window.confirm(`Remove ${member.user.name} from ${team.name}?`)) return;
    setError("");
    try {
      await API.delete(`/api/teams/${id}/members/${member.user._id}`, authConfig());
      await refresh("Member removed from the team.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to remove member.");
    }
  };

  const changeLeader = async userId => {
    setError("");
    try {
      await API.patch(`/api/teams/${id}/leader`, { userId }, authConfig());
      await refresh("Team leader updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update team leader.");
    }
  };

  const deleteTeam = async () => {
    if (!window.confirm(`Delete "${team.name}"? Projects and tasks will be preserved without a team link.`)) return;
    setError("");
    try {
      await API.delete(`/api/teams/${id}`, authConfig());
      navigate("/teams", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to delete team.");
    }
  };

  const createProject = async event => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await API.post("/api/projects", {
        ...projectForm,
        team: id,
        teamMembers: team.members.map(member => member.user._id)
      }, authConfig());
      setProjectForm({ ...emptyProject, manager: team.leader?._id || "" });
      setShowProjectForm(false);
      await refresh("Project assigned to the team.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to create project.");
    } finally {
      setSaving(false);
    }
  };

  const postAnnouncement = async event => {
    event.preventDefault();
    if (!announcement.trim()) return;
    setError("");
    try {
      await API.post(`/api/teams/${id}/announcements`, { message: announcement }, authConfig());
      setAnnouncement("");
      await refresh("Announcement posted.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to post announcement.");
    }
  };

  if (loading) return <p className="py-12 text-center text-slate-500">Loading team...</p>;
  if (!team) return <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error || "Team not found."}<p className="mt-2"><Link to="/teams" className="font-semibold underline">Back to teams</Link></p></div>;
  const stats = detail.stats;

  return (
    <main className="mx-auto max-w-7xl">
      <Link to="/teams" className="text-sm font-semibold text-indigo-700 hover:underline">← Back to teams</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {team.logo ? <img src={team.logo} alt="" className="h-14 w-14 rounded-2xl object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-2xl bg-indigo-100 text-xl font-bold text-indigo-700">{initials(team.name)}</span>}
          <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Team Dashboard</p><h1 className="text-3xl font-bold text-slate-900">{team.name}</h1><p className="mt-1 text-slate-500">{team.description || "No team description."}</p></div>
        </div>
        {isAdmin && <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setEditingTeam(value => !value)} className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold">{editingTeam ? "Close" : "Edit Team"}</button><button type="button" onClick={() => setShowProjectForm(value => !value)} className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white">{showProjectForm ? "Close Project Form" : "+ Assign Project"}</button><button type="button" onClick={deleteTeam} className="rounded-lg border border-red-200 px-4 py-2.5 font-semibold text-red-700 hover:bg-red-50">Delete Team</button></div>}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}

      {editingTeam && isAdmin && <form onSubmit={saveTeam} className={`${card} mb-5`}>
        <h2 className="mb-4 text-lg font-bold">Team information</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div><label className={label} htmlFor="editTeamName">Team name</label><input id="editTeamName" className={field} maxLength={100} value={teamForm.name} onChange={event => setTeamForm(current => ({ ...current, name: event.target.value }))} required /></div>
          <div><label className={label} htmlFor="editTeamLogo">Logo URL</label><input id="editTeamLogo" type="url" className={field} value={teamForm.logo} onChange={event => setTeamForm(current => ({ ...current, logo: event.target.value }))} /></div>
          <div><label className={label} htmlFor="editTeamStatus">Status</label><select id="editTeamStatus" className={field} value={teamForm.status} onChange={event => setTeamForm(current => ({ ...current, status: event.target.value }))}>{["Active", "Archived"].map(value => <option key={value}>{value}</option>)}</select></div>
          <div className="md:col-span-2 lg:col-span-4"><label className={label} htmlFor="editTeamDescription">Description</label><textarea id="editTeamDescription" rows="2" className={field} maxLength={1000} value={teamForm.description} onChange={event => setTeamForm(current => ({ ...current, description: event.target.value }))} /></div>
        </div>
        <button type="submit" className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Save team</button>
      </form>}

      <section className="mb-5 grid gap-3 md:grid-cols-3">
        <article className={card}><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Team Leader</p><p className="mt-2 font-semibold text-slate-900">{team.leader?.name || "Not assigned"}</p><p className="mt-1 text-sm text-slate-500">{team.leader?.email || "—"}</p></article>
        <article className={card}><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Members</p><p className="mt-2 text-2xl font-bold text-slate-900">{team.members.length}</p><p className="mt-1 text-sm text-slate-500">{team.status || "Active"} team</p></article>
        <article className={card}><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Created</p><p className="mt-2 font-semibold text-slate-900">{new Date(team.createdAt).toLocaleDateString()}</p><p className="mt-1 text-sm text-slate-500">Team workspace</p></article>
      </section>

      <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Team statistics">
        {[
          ["Projects", stats.totalProjects],
          ["Active projects", stats.activeProjects],
          ["Completed projects", stats.completedProjects],
          ["Pending tasks", stats.pendingTasks],
          ["Team progress", `${stats.progress}%`]
        ].map(([title, value]) => <div key={title} className={card}><p className="text-sm text-slate-500">{title}</p><p className="mt-2 text-3xl font-bold text-slate-900">{value}</p></div>)}
      </section>
      <section className={`${card} mb-5`}>
        <div className="mb-2 flex justify-between text-sm font-semibold"><h2>Overall progress</h2><span>{stats.progress}%</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${stats.progress}%` }} /></div>
        <p className="mt-2 text-xs text-slate-500">{stats.completedTasks} of {stats.totalTasks} tasks completed</p>
      </section>

      {showProjectForm && isAdmin && <form onSubmit={createProject} className={`${card} mb-5`}>
        <h2 className="mb-4 text-lg font-bold">Create a project for {team.name}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div><label className={label} htmlFor="projectName">Project title *</label><input id="projectName" className={field} maxLength={120} value={projectForm.name} onChange={event => setProjectForm(current => ({ ...current, name: event.target.value }))} required /></div>
          <div><label className={label} htmlFor="projectManager">Project manager</label><select id="projectManager" className={field} value={projectForm.manager} onChange={event => setProjectForm(current => ({ ...current, manager: event.target.value }))}><option value={user?._id}>You (Admin)</option>{team.members.map(member => <option key={member.user._id} value={member.user._id}>{member.user.name} · {member.role}</option>)}</select></div>
          <div><label className={label} htmlFor="projectPriority">Priority</label><select id="projectPriority" className={field} value={projectForm.priority} onChange={event => setProjectForm(current => ({ ...current, priority: event.target.value }))}>{["Low", "Medium", "High"].map(value => <option key={value}>{value}</option>)}</select></div>
          <div><label className={label} htmlFor="projectStart">Start date *</label><input id="projectStart" type="date" className={field} value={projectForm.startDate} onChange={event => setProjectForm(current => ({ ...current, startDate: event.target.value }))} required /></div>
          <div><label className={label} htmlFor="projectEnd">Deadline *</label><input id="projectEnd" type="date" min={projectForm.startDate || undefined} className={field} value={projectForm.endDate} onChange={event => setProjectForm(current => ({ ...current, endDate: event.target.value }))} required /></div>
          <div><label className={label} htmlFor="projectStatus">Status</label><select id="projectStatus" className={field} value={projectForm.status} onChange={event => setProjectForm(current => ({ ...current, status: event.target.value }))}>{["Planning", "Active", "Completed", "On Hold"].map(value => <option key={value}>{value}</option>)}</select></div>
          <div className="md:col-span-2 lg:col-span-3"><label className={label} htmlFor="projectDescription">Description</label><textarea id="projectDescription" rows="2" maxLength={2000} className={field} value={projectForm.description} onChange={event => setProjectForm(current => ({ ...current, description: event.target.value }))} /></div>
        </div>
        <p className="mt-3 text-sm text-slate-500">All current team members will be assigned to this project.</p>
        <button disabled={saving} type="submit" className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{saving ? "Creating..." : "Create Project"}</button>
      </form>}

      <div className="grid gap-5 xl:grid-cols-3">
        <section className={`${card} xl:col-span-2`}>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Team projects</h2><span className="text-sm text-slate-500">{detail.projects.length} total</span></div>
          {detail.projects.length ? <div className="grid gap-3 md:grid-cols-2">
            {detail.projects.map(project => <article key={project._id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2"><Link to={`/projects/${project._id}`} className="font-semibold text-slate-900 hover:text-indigo-700">{project.name}</Link><span className="rounded-full bg-indigo-50 px-2 py-1 text-xs text-indigo-700">{project.status}</span></div>
              <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-500">{project.description || "No description."}</p>
              <div className="mt-3 flex justify-between text-xs text-slate-500"><span>{project.manager?.name || "No manager"}</span><span>Due {formatDate(project.endDate)}</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600" style={{ width: `${project.progress.percentage}%` }} /></div>
              <p className="mt-1 text-right text-xs text-slate-500">{project.progress.percentage}% complete</p>
            </article>)}
          </div> : <p className="py-8 text-center text-sm text-slate-500">No projects assigned to this team yet.</p>}
        </section>

        <section className={card}>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Team members</h2><span className="text-sm text-slate-500">{team.members.length}</span></div>
          <input className={`${field} mb-3`} value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Search members..." aria-label="Search members" />
          {isAdmin && <form onSubmit={addMember} className="mb-4 flex gap-2">
            <select className={field} value={addMemberId} onChange={event => setAddMemberId(event.target.value)} aria-label="Select a member to add"><option value="">Add member...</option>{availableMembers.map(member => <option key={member.user._id} value={member.user._id}>{member.user.name} · {member.user.email}</option>)}</select>
            <input className={`${field} max-w-32`} aria-label="Member role" value={addMemberRole} maxLength={60} onChange={event => setAddMemberRole(event.target.value)} />
            <button type="submit" disabled={!addMemberId} className="shrink-0 rounded-lg bg-indigo-600 px-3 font-semibold text-white disabled:opacity-40">Add</button>
          </form>}
          <div className="space-y-3">
            {members.map(member => <article key={member.user?._id} className="flex items-start gap-3 rounded-lg border border-slate-100 p-3">
              {member.user?.avatarUrl ? <img src={member.user.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{initials(member.user?.name)}</span>}
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{member.user?.name}</p><p className="truncate text-xs text-slate-500">{member.user?.email}</p><p className="mt-1 text-xs text-slate-500">{member.role}{member.user?.designation ? ` · ${member.user.designation}` : ""} · Joined {formatDate(member.joinedAt)}</p></div>
              {isAdmin && <div className="flex flex-col gap-1">
                <button type="button" onClick={() => changeLeader(member.user._id)} disabled={String(team.leader?._id) === String(member.user._id)} className="text-xs font-semibold text-indigo-700 disabled:text-slate-400">{String(team.leader?._id) === String(member.user._id) ? "Leader" : "Make leader"}</button>
                {String(team.leader?._id) !== String(member.user._id) && <button type="button" onClick={() => removeMember(member)} className="text-xs font-medium text-red-600">Remove</button>}
              </div>}
            </article>)}
            {!members.length && <p className="py-5 text-center text-sm text-slate-500">No members match this search.</p>}
          </div>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-lg font-bold">Share an announcement</h2>
          <form onSubmit={postAnnouncement}><textarea className={field} rows="3" maxLength={1000} value={announcement} onChange={event => setAnnouncement(event.target.value)} placeholder="Share an update with your team..." required /><button type="submit" className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Post announcement</button></form>
        </section>

        <section className={card}>
          <h2 className="mb-4 text-lg font-bold">Upcoming deadlines</h2>
          {detail.deadlines.length ? <div className="space-y-3">{detail.deadlines.map(task => <article key={task._id} className="border-b border-slate-100 pb-3 last:border-0"><p className="font-medium">{task.title}</p><p className="text-xs text-slate-500">{task.project?.name} · {task.assignee?.name || "Unassigned"}</p><p className="mt-1 text-xs font-semibold text-indigo-700">{formatDate(task.dueDate)}</p></article>)}</div> : <p className="text-sm text-slate-500">No upcoming deadlines.</p>}
        </section>

        <section className={`${card} xl:col-span-3`}>
          <h2 className="mb-4 text-lg font-bold">Recent team activity</h2>
          {detail.activities.length ? <div className="grid gap-3 md:grid-cols-2">{detail.activities.map(activity => <article key={activity._id} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{activity.type.replaceAll("-", " ")}</p><p className="mt-1 text-sm text-slate-800">{activity.message}</p><p className="mt-2 text-xs text-slate-500">{activity.user?.name} · {activity.project?.name || team.name} · {new Date(activity.createdAt).toLocaleString()}</p></article>)}</div> : <p className="text-sm text-slate-500">No activity yet. Post an announcement to start the conversation.</p>}
        </section>
      </div>
    </main>
  );
}

export default TeamDetails;
