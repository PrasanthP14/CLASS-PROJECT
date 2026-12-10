import { useEffect, useState } from "react";
import API from "../Components/api";

const authConfig = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

function Notifications() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setError("");
    try {
      const response = await API.get("/api/notifications", authConfig());
      setItems(response.data.data);
      setUnreadCount(response.data.unreadCount || 0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    API.get("/api/notifications", { ...authConfig(), signal: controller.signal })
      .then(response => {
        setItems(response.data.data);
        setUnreadCount(response.data.unreadCount || 0);
      })
      .catch(requestError => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.message || "Unable to load notifications.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const markRead = async id => {
    try {
      await API.patch(`/api/notifications/${id}/read`, {}, authConfig());
      window.dispatchEvent(new Event("notifications-change"));
      await loadNotifications();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update notification.");
    }
  };

  const markAllRead = async () => {
    try {
      await API.patch("/api/notifications/read-all", {}, authConfig());
      window.dispatchEvent(new Event("notifications-change"));
      await loadNotifications();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update notifications.");
    }
  };

  return (
    <main className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-end justify-between gap-3">
        <div><h1 className="text-3xl font-bold text-slate-900">Notifications</h1><p className="mt-1 text-slate-500">{unreadCount} unread · assignments, updates, and deadlines</p></div>
        {unreadCount > 0 && <button type="button" onClick={markAllRead} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Mark all as read</button>}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <section className="rounded-xl border border-slate-200 bg-white">
        {loading ? <p className="p-8 text-center text-slate-500">Loading notifications...</p> :
          items.length ? items.map(item => (
            <article key={item._id} className={`flex items-center justify-between gap-4 border-b border-slate-100 p-4 last:border-b-0 ${item.readAt ? "bg-white" : "bg-indigo-50/50"}`}>
              <div>
                <p className="font-medium text-slate-800">{item.message}</p>
                <p className="mt-1 text-xs text-slate-500">{item.type.replaceAll("-", " ")} · {new Date(item.createdAt).toLocaleString()}</p>
              </div>
              {!item.readAt && <button type="button" onClick={() => markRead(item._id)} className="shrink-0 text-sm font-semibold text-indigo-700 hover:underline">Mark read</button>}
            </article>
          )) : <p className="p-8 text-center text-slate-500">You’re all caught up.</p>}
      </section>
    </main>
  );
}

export default Notifications;
