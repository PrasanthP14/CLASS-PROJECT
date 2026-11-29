
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

function Login() {

    const navigate = useNavigate();
    const location = useLocation();

    const [logindata, setFormdata] = useState({
        username: "",
        password: ""
    })

    function handleChange(e) {
        setFormdata({
            ...logindata,
            [e.target.name]: e.target.value
        })
    }

    const handlesubmit = (event) => {
        event.preventDefault()

        const registerdata = location.state

        if (registerdata && logindata.username == registerdata.name &&
            logindata.password == registerdata.password) {

            navigate("./dashboard", {
                state: logindata
            })

        } else {
            alert("Invalid Credentials")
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
                        type="text"
                        placeholder="Enter username"
                        name="username"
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
                        className="w-full bg-blue-500 text-white p-2 rounded hover:bg-blue-600"
                    >
                        Login
                    </button>

                </form>

            </div>
        </div>
    )
}

export default Login
