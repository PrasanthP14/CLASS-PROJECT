import API from "../Components/api";
import { useState,useEffect } from "react";
function AdminDashboard() {

    const [usedata, setUserdata] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    useEffect(() => {
        const getUsers = async () => {
            try {
                const response = await API.get("/api/users/getusers");
                if (response.data?.success === true) {
                    setUserdata(Array.isArray(response.data.data) ? response.data.data : []);
                } else {
                    setError(response.data?.message || "Unable to load users");
                }
            } catch (error) {
                setError(error.response?.data?.message || error.message || "Unable to load users");
            } finally {
                setLoading(false);
            }
        };

        getUsers();
    },[])
    
    return (
    <div>
        <h1>Admin Dashboard</h1>

        {loading && <p>Loading users...</p>}
        {!loading && error && <p>{error}</p>}

        <table>
            <thead>
                <tr>
                    <th>SI No</th>
                    <th>User ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Age</th>
                </tr>
            </thead>

            <tbody>
                {!loading && !error && usedata.length === 0 && (
                    <tr>
                        <td colSpan="5">No users found</td>
                    </tr>
                )}
                {usedata.map((user, index) => (
                    <tr key={user._id}>
                        <td>{index + 1}</td>
                        <td>{user._id}</td>
                        <td>{user.name}</td>
                        <td>{user.email}</td>
                        <td>{user.age}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);
}

export default AdminDashboard ;