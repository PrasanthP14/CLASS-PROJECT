import { useEffect, useMemo, useState } from "react";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const label = "mb-1 block text-sm font-medium text-slate-700";
const initials = name => (name || "?").split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();

function Teams() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || "").trim().toLowerCase() === "admin";
  const [teams, setTeams] = useState([]);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ name: "", description: "", members: [] });
  const [search, setSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTeam, setActiveTeam] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", status: "Active" });
  const [editOpen, setEditOpen] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState("");
  const [teamActionBusy, setTeamActionBusy] = useState(false);

  const refreshTeams = async () => {
    const response = await API.get("/api/teams", authConfig());
    setTeams(response.data.data);
    return response.data.data;
  };

  const showTeamError = requestError => setError(requestError.response?.data?.message || "Unable to update this team.");

  const openEdit = team => {
    setActiveTeam(team);
    setEditForm({ name: team.name, description: team.description || "", status: team.status || "Active" });
    setEditOpen(true);
    setError("");
  };

  const saveTeam = async event => {
    event.preventDefault();
    setTeamActionBusy(true);
    setError("");
    try {
      await API.patch(`/api/teams/${activeTeam._id}`, editForm, authConfig());
      await refreshTeams();
      setEditOpen(false);
      setSuccess("Team updated successfully.");
    } catch (requestError) { showTeamError(requestError); }
    finally { setTeamActionBusy(false); }
  };

  const addMember = async event => {
    event.preventDefault();
    if (!memberToAdd || !activeTeam) return;
    setTeamActionBusy(true);
    setError("");
    try {
      await API.post(`/api/teams/${activeTeam._id}/members`, { userId: memberToAdd }, authConfig());
      const updated = await refreshTeams();
      setActiveTeam(updated.find(team => team._id === activeTeam._id));
      setMemberToAdd("");
      setSuccess("Member added to the team.");
    } catch (requestError) { showTeamError(requestError); }
    finally { setTeamActionBusy(false); }
  };

  const removeMember = async member => {
    if (!window.confirm(`Remove ${member.user?.name || "this member"} from ${activeTeam.name}?`)) return;
    setTeamActionBusy(true);
    setError("");
    try {
      await API.delete(`/api/teams/${activeTeam._id}/members/${member.user._id}`, authConfig());
      const updated = await refreshTeams();
      setActiveTeam(updated.find(team => team._id === activeTeam._id));
      setSuccess("Member removed from the team.");
    } catch (requestError) { showTeamError(requestError); }
    finally { setTeamActionBusy(false); }
  };

  const deleteTeam = async team => {
    if (!window.confirm(`Delete “${team.name}”? Registered user accounts will remain unchanged.`)) return;
    setError("");
    try {
      await API.delete(`/api/teams/${team._id}`, authConfig());
      setTeams(current => current.filter(item => item._id !== team._id));
      if (activeTeam?._id === team._id) setActiveTeam(null);
      setSuccess("Team deleted successfully.");
    } catch (requestError) { showTeamError(requestError); }
  };

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/teams", { ...authConfig(), signal: controller.signal })
      .then(response => setTeams(response.data.data))
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load teams.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    if (isAdmin) {
      API.get("/api/teams/available-users", { ...authConfig(), signal: controller.signal })
        .then(response => setMembers(response.data.data.filter(member => String(member._id) !== String(user?._id))))
        .catch(requestError => {
          if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load workspace members.");
        })
        .finally(() => { if (!controller.signal.aborted) setMembersLoading(false); });
    }
    return () => controller.abort();
  }, [isAdmin, user?._id]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(""), 4000);
    return () => window.clearTimeout(timer);
  }, [success]);

  const visibleTeams = useMemo(() => teams.filter(team =>
    `${team.name} ${team.description || ""}`.toLowerCase().includes(search.toLowerCase())
  ), [teams, search]);
  const availableMembers = members.filter(member =>
    `${member.name} ${member.email} ${member.designation || ""}`.toLowerCase().includes(memberSearch.toLowerCase())
  );
  const selectedMembers = members.filter(member => form.members.includes(member._id));

  const toggleMember = id => setForm(current => ({
    ...current,
    members: current.members.includes(id)
      ? current.members.filter(memberId => memberId !== id)
      : [...new Set([...current.members, id])]
  }));

  const createTeam = async event => {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Enter a team name.");
      return;
    }
    if (!form.members.length) {
      setError("Select at least one team member.");
      return;
    }
    setSaving(true);
    try {
      const response = await API.post("/api/teams", {
        name: form.name.trim(),
        description: form.description.trim(),
        members: form.members,
        leader: form.members[0]
      }, authConfig());
      await refreshTeams();
      setForm({ name: "", description: "", members: [] });
      setMemberSearch("");
      setSuccess(`“${response.data.data.name}” was created successfully.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to create team.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          {isAdmin && <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-700">Admin Workspace</p>}
          <h1 className="text-3xl font-bold text-slate-900">Teams</h1>
          <p className="mt-1 text-slate-500">Create Teams, add registered Users, and inspect membership without deleting accounts.</p>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {success && <p role="status" className="fixed right-5 top-20 z-50 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-lg">{success}</p>}

      {isAdmin && <form onSubmit={createTeam} className="mb-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="mb-5">
          <h2 className="text-2xl font-bold text-slate-900">Create Team</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={label} htmlFor="teamName">Team name</label>
            <input id="teamName" className={field} maxLength={100} placeholder="Enter team name" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} required />
          </div>
          <div>
            <label className={label} htmlFor="teamDescription">Description</label>
            <textarea id="teamDescription" rows="2" maxLength={1000} placeholder="Enter team description" className={`${field} min-h-10 resize-y`} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} />
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">Members</h3>
            <label className="w-full sm:max-w-xs">
              <span className="sr-only">Search registered members</span>
              <input className={field} value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Search members..." />
            </label>
          </div>
          {membersLoading ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">Loading registered members...</p> : availableMembers.length ? <div className="grid max-h-80 gap-3 overflow-y-auto p-0.5 md:grid-cols-2 lg:grid-cols-3">
            {availableMembers.map(member => {
              const selected = form.members.includes(member._id);
              return <label key={member._id} className={`flex min-h-[76px] min-w-0 cursor-pointer items-center gap-3 rounded-md border px-4 py-3 transition ${selected ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-200" : "border-slate-400 bg-white hover:border-indigo-500 hover:bg-slate-50"}`}>
                <input type="checkbox" checked={selected} onChange={() => toggleMember(member._id)} className="h-4 w-4 shrink-0 accent-indigo-600" />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900">{member.name}</span><span className="block truncate text-xs text-slate-600">{member.email}</span></span>
              </label>;
            })}
          </div> : <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">{members.length ? "No members match your search." : "No active registered users are available to add."}</p>}
          <p className="mt-3 text-sm font-medium text-slate-600">Selected Members: <span className="font-semibold text-indigo-700">{selectedMembers.length}</span></p>
        </div>
        <div className="mt-6 flex justify-center">
          <button type="submit" disabled={saving || !form.name.trim() || !form.members.length} className="min-w-44 rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Creating..." : "Create Team"}</button>
        </div>
      </form>}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-bold text-slate-900">Team Details</h2><p className="mt-1 text-sm text-slate-500">View and manage your created teams.</p></div>
          <input className={`${field} max-w-sm`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Search teams..." aria-label="Search teams" />
        </div>
        {loading ? <p className="py-10 text-center text-slate-500">Loading teams...</p> :
          visibleTeams.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleTeams.map(team => <article key={team._id} className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-200 hover:shadow-sm">
              <div className="flex items-center gap-3">
                {team.logo ? <img src={team.logo} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-100 text-lg font-bold text-indigo-700">{initials(team.name)}</span>}
                <div className="min-w-0 flex-1"><h3 className="truncate text-lg font-bold text-slate-900">{team.name}</h3><p className="text-sm text-slate-500">{team.members?.length || 0} members</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${team.status === "Archived" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>{team.status || "Active"}</span>
              </div>
              <p className="mt-4 line-clamp-2 min-h-10 text-sm text-slate-600">{team.description || "No team description yet."}</p>
              <div className="mt-4 flex items-center gap-3">
                <div className="flex shrink-0 -space-x-2">
                  {(team.members || []).slice(0, 4).map(member => member.user?.avatarUrl
                    ? <img key={member.user._id} src={member.user.avatarUrl} alt={member.user.name} title={member.user.name} className="h-8 w-8 rounded-full border-2 border-white object-cover" />
                    : <span key={member.user?._id} title={member.user?.name} className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-slate-200 text-xs font-semibold text-slate-700">{initials(member.user?.name)}</span>)}
                  {team.members?.length > 4 && <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-semibold text-slate-600">+{team.members.length - 4}</span>}
                </div>
                <div className="min-w-0 flex-1"><p className="truncate text-xs text-slate-500">Leader</p><p className="truncate text-sm font-medium text-slate-800">{team.leader?.name || "Not assigned"}</p></div>
              </div>
              <div className="mt-4 max-h-44 space-y-2 overflow-y-auto border-t border-slate-100 pt-3">
                {(team.members || []).map((member, index) => <div key={member.user?._id || `${team._id}-${index}`} className="flex min-w-0 items-center gap-2">
                  {member.user?.avatarUrl ? <img src={member.user.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{initials(member.user?.name)}</span>}
                  <span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-800">{member.user?.name || "Inactive member"}</span><span className="block truncate text-xs text-slate-500">{member.user?.email || "Account unavailable"}</span></span>
                </div>)}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">Created {team.createdAt ? new Date(team.createdAt).toLocaleDateString() : "—"}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setActiveTeam(team); setEditOpen(false); setError(""); }} className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100">View Details</button>
                  {isAdmin && <>
                    <button type="button" onClick={() => openEdit(team)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit Team</button>
                    <button type="button" onClick={() => { setActiveTeam(team); setEditOpen(false); setError(""); }} className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50">Add Members</button>
                    <button type="button" onClick={() => { setActiveTeam(team); setEditOpen(false); setError(""); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Remove Members</button>
                    <button type="button" onClick={() => deleteTeam(team)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Delete Team</button>
                  </>}
                </div>
              </div>
            </article>)}
          </div> : <div className="py-10 text-center"><p className="font-semibold text-slate-700">{search ? "No teams match your search." : isAdmin ? "No teams created yet. Create your first team above." : "You have not been added to a team yet."}</p></div>}
      </section>
      {activeTeam && <div role="dialog" aria-modal="true" aria-labelledby="teamDialogTitle" className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) { setActiveTeam(null); setEditOpen(false); } }}>
        <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl md:p-7">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="teamDialogTitle" className="text-2xl font-bold text-slate-900">{editOpen ? "Edit Team" : activeTeam.name}</h2><p className="mt-1 text-sm text-slate-500">{editOpen ? "Update team information." : "Team details and membership."}</p></div><button type="button" aria-label="Close" onClick={() => { setActiveTeam(null); setEditOpen(false); }} className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100">✕</button></div>
          {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {editOpen ? <form onSubmit={saveTeam} className="space-y-4"><div><label className={label} htmlFor="editTeamName">Team name</label><input id="editTeamName" className={field} maxLength={100} required value={editForm.name} onChange={event => setEditForm(current => ({ ...current, name: event.target.value }))} /></div><div><label className={label} htmlFor="editTeamDescription">Description</label><textarea id="editTeamDescription" className={field} rows="3" maxLength={1000} value={editForm.description} onChange={event => setEditForm(current => ({ ...current, description: event.target.value }))} /></div><div><label className={label} htmlFor="editTeamStatus">Status</label><select id="editTeamStatus" className={field} value={editForm.status} onChange={event => setEditForm(current => ({ ...current, status: event.target.value }))}><option>Active</option><option>Archived</option></select></div><button disabled={teamActionBusy} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{teamActionBusy ? "Saving..." : "Save changes"}</button></form> : <>
            <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Team Leader</p><p className="mt-1 font-semibold">{activeTeam.leader?.name || "Not assigned"}</p><p className="text-xs text-slate-500">{activeTeam.leader?.email}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Members</p><p className="mt-1 font-semibold">{activeTeam.members?.length || 0}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Created</p><p className="mt-1 font-semibold">{activeTeam.createdAt ? new Date(activeTeam.createdAt).toLocaleDateString() : "—"}</p></div></div>
            <p className="my-4 text-sm text-slate-600">{activeTeam.description || "No team description yet."}</p>
            {isAdmin && <form onSubmit={addMember} className="mb-4 flex gap-2"><select className={field} value={memberToAdd} onChange={event => setMemberToAdd(event.target.value)} aria-label="Select member to add"><option value="">Add a workspace member...</option>{members.filter(member => !(activeTeam.members || []).some(item => String(item.user?._id) === String(member._id))).map(member => <option key={member._id} value={member._id}>{member.name} · {member.email}</option>)}</select><button disabled={!memberToAdd || teamActionBusy} className="shrink-0 rounded-lg bg-indigo-600 px-4 font-semibold text-white disabled:opacity-50">Add</button></form>}
            <h3 className="mb-2 font-semibold text-slate-900">Team members</h3><div className="space-y-2">{(activeTeam.members || []).map(member => <div key={member.user?._id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">{member.user?.avatarUrl ? <img src={member.user.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">{initials(member.user?.name)}</span>}<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{member.user?.name || "Inactive member"}</p><p className="truncate text-xs text-slate-500">{member.user?.email || "Account unavailable"}</p></div>{isAdmin && String(activeTeam.leader?._id) !== String(member.user?._id) && <button type="button" disabled={teamActionBusy} onClick={() => removeMember(member)} className="text-sm font-semibold text-red-600 disabled:opacity-50">Remove</button>}</div>)}{!activeTeam.members?.length && <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No members on this team.</p>}</div>
          </>}
        </section>
      </div>}
    </main>
  );
}

export default Teams;
