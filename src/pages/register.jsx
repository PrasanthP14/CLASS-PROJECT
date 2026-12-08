import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Registerschema } from "../Components/Formschema/Registerschema.js";
import { zodResolver } from "@hookform/resolvers/zod";
import API from "../Components/api.js";

function Register() {
    const navigate=useNavigate();
    const {register, handleSubmit,formState:{errors}}=useForm({
        resolver: zodResolver(Registerschema)
    });
    

    const onSubmit1=async(data)=>{
        console.log(data)
        try{
            const response=await API.post("/api/users/register",
                data
            );
            console.log("backend response:",response.data);
            if(response.data.success===true){
                alert("Registration success");
                navigate("/login");
            }
        }
        catch(error){
            console.log(error);
            alert(error.response?.data?.message || "Register failed");
        }
    }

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
                <p className="text-red-600">{errors.name?.message}</p>

                <label>Email</label>
                <input
                    type="email"
                    placeholder="Enter your email"
                    {...register("email")}
                    className="border p-2 m-2 w-full"
                />
                <p className="text-orange-600">{errors.email?.message}</p>

                <label>Password</label>
                <input
                    type="password"
                    placeholder="Enter password"
                    {...register("password")}
                    className="border p-2 m-2 w-full"
                />
                <p className="text-yellow-600">{errors.password?.message}</p>

                <label>Age</label>
                <input
                    type="number"
                    placeholder="Enter your age"
                    {...register("age")}
                    className="border p-2 m-2 w-full"
                />
                <p className="text-red-600">{errors.age?.message}</p>

                <button
                    type="submit"
<<<<<<< HEAD:frontend/src/pages/Register.jsx
                    className="bg-blue-600 text-blue p-2 w-full mt-3"
=======
                    className="bg-blue-500 text-blue p-2 w-full mt-3"
>>>>>>> 4d36a141b7e2538437db6339b7461291d7ea1ddb:src/pages/register.jsx
                >
                    Register
                </button>

        

            </form>
        </div>
    );
}

export default Register;
