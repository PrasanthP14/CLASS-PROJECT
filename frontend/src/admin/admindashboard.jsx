import API from "../../components/api";
import { useState,useEffect } from "react";
function AdminDashboard() {

    const[usedata,setUserdata] = useState([])
    useEffect(() => {
        const getUsers = async () => {
            try {
                const response = await API.get("/api/users/getusers");

                if (response.data.success === true) {
                    setUserdata(response.data.data);
                } else {
                    console.log(response.data.message);
                }

            } catch (error) {
                console.error(error.response?.data || error.message);
            }
        };

        getUsers();
    },[])
    
    return (
    <div>
        <h1>Admin Dashboard</h1>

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