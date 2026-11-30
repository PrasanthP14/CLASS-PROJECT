import { useForm } from "react-hook-form";
import { useNavigate, Link } from "react-router-dom";

function Register() {

    const navigate = useNavigate();

    const { register, handleSubmit } = useForm();

    const onSubmit1=async(data)=>{
        console.log(data)
        try{
            const response=await API.post("/api/users/register",
                data
            )
            console.log(response)
            if(response.data.success===true){
                 alert("register succes")
        navigate("/")

            }
        }
        catch(error){
            console.log(error);
        }}


    return (
        <div className="flex justify-center items-center min-h-screen">

            <form
                onSubmit={handleSubmit(onSubmit1)}
                className="border p-6 rounded-lg w-80"
            >

                <h1 className="text-2xl font-bold text-center mb-4">
                    Register
                </h1>

                <label>Name</label>
                <input
                    type="text"
                    placeholder="Enter your name"
                    {...register("name")}
                    className="border p-2 m-2 w-full"
                />

                <label>Email</label>
                <input
                    type="email"
                    placeholder="Enter your email"
                    {...register("email")}
                    className="border p-2 m-2 w-full"
                />

                <label>Password</label>
                <input
                    type="password"
                    placeholder="Enter password"
                    {...register("password")}
                    className="border p-2 m-2 w-full"
                />

                <label>Age</label>
                <input
                    type="number"
                    placeholder="Enter your age"
                    {...register("age")}
                    className="border p-2 m-2 w-full"
                />

                <button
                    type="submit"
                    className="bg-blue-500 text-white p-2 w-full mt-3"
                >
                    Register
                </button>

        

            </form>
        </div>
    );
}

export default Register;
