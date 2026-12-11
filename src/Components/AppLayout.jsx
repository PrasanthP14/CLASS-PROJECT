import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";
import API from "./api";

function AppLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const links = user?.role === "admin"
    ? [
        ["Dashboard", "/dashboard"],
        ["Projects", "/projects"],
        ["My Tasks", "/my-task"],
        ["Team Management", "/team"],
        ["My Teams", "/teams"],
        ["Notifications", "/notifications"],
        ["Users", "/admin/users"],
        ["Reports", "/reports"],
        ["Settings", "/settings"]
      ]
    : [
        ["Dashboard", "/dashboard"],
        ["My Projects", "/projects"],
        ["My Teams", "/teams"],
        ["My Tasks", "/my-task"],
        ["Notifications", "/notifications"],
        ["Profile", "/settings"]
      ];

  useEffect(() => {
    const controller = new AbortController();
    const refreshCount = () => API.get("/api/notifications", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      signal: controller.signal
    }).then(response => {
      setUnreadCount(response.data.unreadCount || 0);
      setNotificationError("");
    }).catch(requestError => {
        if (!controller.signal.aborted) {
          setUnreadCount(0);
          setNotificationError(requestError.response?.data?.message || "Notifications are unavailable.");
        }
      });
    refreshCount();
    window.addEventListener("notifications-change", refreshCount);
    return () => {
      controller.abort();
      window.removeEventListener("notifications-change", refreshCount);
    };
  }, [location.pathname]);

  const signOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 lg:flex">
      <aside className={`fixed inset-y-0 left-0 z-20 w-64 border-r border-slate-200 bg-white p-5 transition-transform lg:static lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <Link to="/dashboard" className="text-xl font-bold tracking-tight text-indigo-700">TaskFlow</Link>
        <p className="mb-7 mt-1 text-xs text-slate-500">Project & Task Management</p>
        <nav className="space-y-1">
          {links.map(([label, path]) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `block rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <span className="flex items-center justify-between">
                {label}
                {path === "/notifications" && unreadCount > 0 && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">{unreadCount}</span>}
              </span>
            </NavLink>
          ))}
        </nav>
        {notificationError && <p role="status" className="mt-3 text-xs text-amber-700">{notificationError}</p>}
        <button type="button" onClick={signOut} className="mt-8 w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50">Log out</button>
      </aside>
      {menuOpen && <button type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-10 bg-slate-950/30 lg:hidden" />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMenuOpen(value => !value)} className="rounded border border-slate-200 px-2 py-1 text-sm lg:hidden">Menu</button>
            <p className="text-sm font-medium text-slate-600">{user?.role === "admin" ? "Administrator" : "Workspace"}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
            <p className="text-xs capitalize text-slate-500">{user?.role}</p>
          </div>
        </header>
        <div className="p-4 md:p-8"><Outlet /></div>
      </div>
    </div>
  );
}

export default AppLayout;
