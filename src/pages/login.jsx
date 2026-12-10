import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

function Login() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", requestedRole: "user", adminKey: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const change = event => setForm(current => ({
    ...current,
    [event.target.name]: event.target.value,
    ...(event.target.name === "requestedRole" && event.target.value !== "admin" ? { adminKey: "" } : {})
  }));
  const submit = async event => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await API.post("/api/auth/login", form);
      localStorage.setItem("token", response.data.token);
      setUser({ ...response.data.user, _id: response.data.user.id });
      window.dispatchEvent(new Event("auth-change"));
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-indigo-700 p-12 text-white lg:flex">
        <p className="text-xl font-bold">TaskFlow</p>
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-200">Project & Task Management</p>
          <h1 className="max-w-lg text-5xl font-bold leading-tight">Welcome to Project</h1>
          <p className="mt-5 max-w-lg text-indigo-100">Plan projects, assign work, and track progress in one clear workspace.</p>
        </div>
        <p className="text-sm text-indigo-200">Secure workspace access</p>
      </section>
      <section className="flex items-center justify-center p-5 sm:p-10">
        <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <p className="text-sm font-semibold text-indigo-700">Welcome back</p>
          <h2 className="mt-1 text-3xl font-bold text-slate-900">Sign in to TaskFlow</h2>
          <p className="mt-2 text-sm text-slate-500">Choose your account type. Access is verified by the server.</p>
          <fieldset className="mt-6 grid grid-cols-2 gap-3">
            {["user", "admin"].map(role => (
              <label key={role} className={`cursor-pointer rounded-lg border p-3 text-center text-sm font-semibold capitalize ${form.requestedRole === role ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600"}`}>
                <input className="sr-only" type="radio" name="requestedRole" value={role} checked={form.requestedRole === role} onChange={change} />
                {role} login
              </label>
            ))}
          </fieldset>
          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" value={form.email} onChange={change} required />
          <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" value={form.password} onChange={change} required />
          {form.requestedRole === "admin" && <>
            <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="adminKey">ADMIN KEY</label>
            <input id="adminKey" name="adminKey" type="password" autoComplete="off" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" value={form.adminKey} onChange={change} required />
          </>}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {loading ? "Signing in..." : "Sign In"}
          </button>
          <p className="mt-5 text-center text-sm text-slate-500">New to TaskFlow? <Link to="/register" className="font-semibold text-indigo-700 hover:underline">Create an account</Link></p>
        </form>
      </section>
    </main>
  );
}

export default Login;
