import { Link, Outlet } from "react-router-dom";

function Admin() {
    return (
        <div>
            <h1>TaskFlow Admin Panel</h1>

            <h2>Workspace Administration</h2>

            <p>Project and task management</p>
            <nav className="my-4 flex flex-wrap gap-4">
                <Link to="/admin/dashboard">Dashboard</Link>
                <Link to="/admin/settings">Settings</Link>
                <Link to="/admin/userdetails">Users</Link>
                <Link to="/my-task">Tasks</Link>
            </nav>
            <Outlet />
        </div>
    );
}

export default Admin;