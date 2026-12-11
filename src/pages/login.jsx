import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../Components/api";
import { useAuth } from "../Components/useAuth";

function Login() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", loginType: "user", adminKey: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminKey, setShowAdminKey] = useState(false);
  const submitting = useRef(false);

  const change = event => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === "loginType" && value !== "admin" ? { adminKey: "" } : {})
    }));
    setError("");
  };

  const submit = async event => {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    if (form.loginType === "admin" && !form.adminKey.trim()) {
      setError("Please enter Admin Special Key.");
      return;
    }
    submitting.current = true;
    setLoading(true);
    try {
      const response = await API.post("/api/auth/login", {
        email: form.email,
        password: form.password,
        loginType: form.loginType,
        adminKey: form.adminKey
      });
      localStorage.setItem("token", response.data.token);
      setUser({ ...response.data.user, _id: response.data.user.id });
      window.dispatchEvent(new Event("auth-change"));
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in.");
    } finally {
      submitting.current = false;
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
              <label key={role} className={`cursor-pointer rounded-lg border p-3 text-center text-sm font-semibold capitalize transition-colors duration-200 ${form.loginType === role ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:border-indigo-200"}`}>
                <input className="sr-only" type="radio" name="loginType" value={role} checked={form.loginType === role} onChange={change} disabled={loading} />
                {role} login
              </label>
            ))}
          </fieldset>
          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" value={form.email} onChange={change} required disabled={loading} />
          <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
          <div className="relative mt-1">
            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-16 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" value={form.password} onChange={change} required disabled={loading} />
            <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-3 text-sm font-medium text-indigo-700 hover:text-indigo-900">{showPassword ? "Hide" : "Show"}</button>
          </div>
          <div className={`overflow-hidden transition-all duration-300 ease-in-out ${form.loginType === "admin" ? "mt-4 max-h-32 opacity-100" : "mt-0 max-h-0 opacity-0"}`} aria-hidden={form.loginType !== "admin"}>
            <label className="block text-sm font-medium text-slate-700" htmlFor="adminKey">Admin Special Key</label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" strokeLinecap="round" />
                </svg>
              </span>
              <input id="adminKey" name="adminKey" type={showAdminKey ? "text" : "password"} autoComplete="off" tabIndex={form.loginType === "admin" ? 0 : -1} disabled={form.loginType !== "admin" || loading} className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-16 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" value={form.adminKey} onChange={change} required={form.loginType === "admin"} />
              <button type="button" disabled={form.loginType !== "admin"} onClick={() => setShowAdminKey(value => !value)} aria-label={showAdminKey ? "Hide Admin Special Key" : "Show Admin Special Key"} className="absolute inset-y-0 right-3 text-sm font-medium text-indigo-700 hover:text-indigo-900 disabled:hidden">{showAdminKey ? "Hide" : "Show"}</button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Enter your authorized administrator key.</p>
          </div>
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? "Signing in..." : "Sign In"}
          </button>
          <p className="mt-5 text-center text-sm text-slate-500">New to TaskFlow? <Link to="/register" className="font-semibold text-indigo-700 hover:underline">Create an account</Link></p>
        </form>
      </section>
    </main>
  );
}

export default Login;
