import { useEffect, useState } from "react";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const fields = [["name", "Full Name"], ["email", "Email"], ["contactNumber", "Contact Number"], ["department", "Department"]];

function Settings() {
  const { setUser } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", contactNumber: "", department: "" });
  const [profileDetails, setProfileDetails] = useState({ role: "", designation: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/users/profile", { ...authConfig(), signal: controller.signal })
      .then(response => {
        const profile = response.data.data;
        setForm({
          name: profile.name || "",
          email: profile.email || "",
          contactNumber: profile.contactNumber || "",
          department: profile.department || ""
        });
        setProfileDetails({ role: profile.role || "", designation: profile.designation || "" });
        setUser(profile);
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load your profile.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [setUser]);

  const submit = async event => {
    event.preventDefault();
    setError("");
    setSuccess("");
    try {
      const response = await API.patch("/api/users/profile", form, authConfig());
      setUser(response.data.data);
      setProfileDetails({ role: response.data.data.role || "", designation: response.data.data.designation || "" });
      setSuccess("Profile updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update your profile.");
    }
  };

  if (loading) return <p className="py-12 text-center text-slate-500">Loading profile...</p>;
  return (
    <main className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold text-slate-900">Profile Settings</h1>
      <p className="mb-6 mt-1 text-slate-500">Update your account information.</p>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-700">{success}</p>}
      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <div><p className="mb-1 text-sm font-medium text-slate-700">Role</p><p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700">{profileDetails.role === "admin" ? "Administrator" : "Team Member"}</p></div>
          <div><p className="mb-1 text-sm font-medium text-slate-700">Designation</p><p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700">{profileDetails.designation || "Not set"}</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([name, title]) => <div key={name}>
            <label htmlFor={name} className="mb-1 block text-sm font-medium text-slate-700">{title}</label>
            <input id={name} name={name} type={name === "email" ? "email" : "text"} value={form[name]} onChange={event => setForm(current => ({ ...current, [name]: event.target.value }))} maxLength={120} required={name === "name" || name === "email"} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </div>)}
        </div>
        <button type="submit" className="mt-5 rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white">Save Profile</button>
      </form>
    </main>
  );
}

export default Settings;
