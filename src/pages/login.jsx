import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../Components/api.js'
import { jwtDecode } from "jwt-decode";

function Login() {

    const navigate = useNavigate();
    const [logindata, setFormdata] = useState({
        email: "",
        password: ""
    })

    function handleChange(e) {
        setFormdata({
            ...logindata,
            [e.target.name]: e.target.value
        })
    }

    const handlesubmit = async (event) => {
        event.preventDefault()
        try {
            const response = await API.post("/api/users/login", logindata)
            if (response.data.success === true) {
                localStorage.setItem("token", response.data.token)
                const decode = jwtDecode(response.data.token)
                
                alert("Login success")
                navigate("/admin/dashboard")
                navigate("/dashboard", { state: response.data.user })
            }
        } catch (error) {
            alert(error.response?.data?.message || "Login failed")
        }
    }

    return (
        <div className="flex justify-center items-center min-h-screen bg-gray-100">

            <div className="bg-white p-8 rounded-lg shadow-md w-80">

                <h1 className="text-2xl font-bold text-center mb-6">
                    Login Page
                </h1>

                <form onSubmit={handlesubmit}>

                    <input
                        type="email"
                        placeholder="Enter email"
                        name="email"
                        onChange={handleChange}
                        className="w-full border p-2 rounded mb-4"
                    />

                    <input
                        type="password"
                        placeholder="Enter password"
                        name="password"
                        onChange={handleChange}
                        className="w-full border p-2 rounded mb-4"
                    />

                    <button
                        type="submit"
                        className="w-full bg-blue-500 text-white p-2 rounded hover:bg-blue-500"
                    >
                        Login
                    </button>

                </form>

            </div>
        </div>
    )
}

export default Login
