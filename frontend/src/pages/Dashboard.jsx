import { useLocation } from "react-router-dom";

function Dashboard(){
const location=useLocation();
   const userdata=location.state;
    return (
        <>
        <h1>Dashboard</h1>
        
        { /*  <button onClick={userdata}>Button</button> */}
        {userdata && (
            <>
                <div>{userdata.name}</div>
                <div>{userdata.email}</div>
            </>
        )}

        </>
    );
}
export default Dashboard