import { useEffect, useState } from "react";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const availabilityOptions = ["Available", "Busy", "Unavailable"];
const emptyForm = { name: "", email: "", password: "", designation: "Employee", department: "", contactNumber: "", availability: "Available" };
const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const label = "mb-1 block text-sm font-medium text-slate-700";

function Team() {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadMembers = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await API.get("/api/team", authConfig());
      setMembers(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load team members.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/team", { ...authConfig(), signal: controller.signal })
      .then(response => setMembers(response.data.data))
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load team members.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const change = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const submitMember = async event => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const payload = { ...form };
    if (editingId) delete payload.password;
    try {
      if (editingId) {
        await API.patch(`/api/team/${editingId}`, payload, authConfig());
        setSuccess("Team member updated.");
      } else {
        await API.post("/api/team", payload, authConfig());
        setSuccess("Account and team profile created.");
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await loadMembers(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save the team member.");
    }
  };

  const editMember = member => {
    setForm({
      name: member.user.name,
      email: member.user.email,
      password: "",
      designation: member.user.designation,
      department: member.user.department,
      contactNumber: member.user.contactNumber,
      availability: member.user.availability
    });
    setEditingId(member._id);
    setShowForm(true);
  };

  const deleteMember = async member => {
    if (!window.confirm(`Deactivate ${member.user.name}? Their tasks will be unassigned and project access removed.`)) return;
    setError("");
    setSuccess("");
    try {
      await API.delete(`/api/team/${member._id}`, authConfig());
      setSuccess("Team member deactivated and access removed.");
      await loadMembers(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to deactivate the team member.");
    }
  };

  const input = (name, title, type = "text", required = false) => (
    <div key={name}>
      <label className={label} htmlFor={name}>{title}{required ? " *" : ""}</label>
      <input id={name} name={name} type={type} className={field} value={form[name]} onChange={change} maxLength={name === "password" ? 128 : 120} required={required} autoComplete={name === "password" ? "new-password" : "off"} />
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Team Management</h1>
          <p className="mt-1 text-slate-500">Manage login-enabled team accounts, assignments, and availability.</p>
        </div>
        <button type="button" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(value => !value); }} className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">
          {showForm ? "Close Form" : "+ Add Team Member"}
        </button>
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}

      {showForm && (
        <form onSubmit={submitMember} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-xl font-bold">{editingId ? "Edit Team Member" : "Add Team Member"}</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {input("name", "Full Name", "text", true)}
            {input("email", "Email", "email", true)}
            {!editingId && input("password", "Temporary Password", "password", true)}
            {input("designation", "Role / Designation", "text", true)}
            {input("department", "Department")}
            {input("contactNumber", "Contact Number", "tel")}
            <div>
              <label className={label} htmlFor="availability">Availability</label>
              <select id="availability" name="availability" className={field} value={form.availability} onChange={change}>
                {availabilityOptions.map(option => <option key={option}>{option}</option>)}
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">A team member can use this email and temporary password to sign in as a User.</p>
          <div className="mt-5 flex gap-3">
            <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white">{editingId ? "Save Changes" : "Create Account"}</button>
            <button type="button" className="rounded-lg border border-slate-300 px-5 py-2.5" onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}>Cancel</button>
          </div>
        </form>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Team members">
        {loading ? <p className="py-8 text-center text-slate-500">Loading team members...</p> :
          members.length === 0 ? <p className="py-8 text-center text-slate-500">No team members yet. Add a member to create a login account.</p> :
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr>{["Member", "Role / Department", "Projects", "Assigned Tasks · Status", "Availability", "Actions"].map(heading => <th className="px-3 py-3 font-semibold" key={heading}>{heading}</th>)}</tr></thead>
                <tbody>
                  {members.map(member => (
                    <tr className="border-t border-slate-100" key={member._id}>
                      <td className="px-3 py-3"><p className="font-semibold">{member.user?.name}</p><p className="text-xs text-slate-500">{member.user?.email}</p></td>
                      <td className="px-3 py-3">{member.user?.designation}<p className="text-xs text-slate-500">{member.user?.department || "No department"}</p></td>
                      <td className="px-3 py-3">{member.projectCount}</td>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{member.taskCount}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {["Todo", "Pending", "In Progress", "Review", "Completed"]
                            .filter(status => member.taskStatusCounts?.[status])
                            .map(status => `${status}: ${member.taskStatusCounts[status]}`)
                            .join(" · ") || "No assigned tasks"}
                        </p>
                      </td>
                      <td className="px-3 py-3">{member.user?.availability}</td>
                      <td className="px-3 py-3"><div className="flex gap-3">
                        <button type="button" onClick={() => editMember(member)} className="font-medium text-indigo-600 hover:underline">Edit</button>
                        <button type="button" onClick={() => deleteMember(member)} className="font-medium text-red-600 hover:underline">Deactivate</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
      </section>
    </main>
  );
}

export default Team;
