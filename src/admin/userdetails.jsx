import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

function UserDetails() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/users/getusers", { ...authConfig(), signal: controller.signal })
      .then(response => setUsers(response.data.data))
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") setError(requestError.response?.data?.message || "Unable to load users.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const visibleUsers = users.filter(user => `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <main className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Administration</p><h1 className="mt-1 text-3xl font-bold">Users</h1><p className="mt-1 text-slate-500">Registered accounts and access roles.</p></div>
        <Link to="/team" className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white">Manage Team</Link>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input aria-label="Search users" className="mb-4 w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2" placeholder="Search name or email..." value={search} onChange={event => setSearch(event.target.value)} />
        {loading ? <p className="py-8 text-center text-slate-500">Loading users...</p> : visibleUsers.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>{["Name", "Email", "Role", "Department", "Account"].map(item => <th className="px-3 py-3 font-semibold" key={item}>{item}</th>)}</tr></thead>
            <tbody>{visibleUsers.map(user => <tr className="border-t border-slate-100" key={user._id}>
              <td className="px-3 py-3 font-medium">{user.name}</td><td className="px-3 py-3">{user.email}</td><td className="px-3 py-3 capitalize">{user.role}</td><td className="px-3 py-3">{user.department || "—"}</td><td className="px-3 py-3">{user.isActive === false ? "Deactivated" : "Active"}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="py-8 text-center text-slate-500">No users found.</p>}
      </section>
    </main>
  );
}

export default UserDetails;
