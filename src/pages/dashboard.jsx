
import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function Dashboard() {

  const location = useLocation();

  const [userdata, setUserdata] = useState("");

  useEffect(() => {
    setUserdata(location.state);
  }, [location.state]);

  return (
    <div>
      <h1>Dashboard Page</h1>
      <p>Welcome to Dashboard</p>
      <p>Welcome {userdata?.email}</p>
    </div>
  )
}

export default Dashboard
