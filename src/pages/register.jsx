import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Registerschema } from "../Components/Formschema/Registerschema.js";
import API from "../Components/api.js";

function Register() {
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(Registerschema)
  });

  const submit = async data => {
    setSubmitError("");
    try {
      await API.post("/api/auth/register", data);
      navigate("/login", { replace: true });
    } catch (error) {
      const message = error.response?.data?.message;
      if (message) {
        setSubmitError(message);
      } else if (error.code === "ERR_NETWORK") {
        setSubmitError("Cannot reach the TaskFlow API. Start the backend or check the API URL and CORS settings.");
      } else {
        setSubmitError("Registration could not be completed. Please try again.");
      }
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4">
      <form onSubmit={handleSubmit(submit)} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-semibold text-indigo-700">TaskFlow</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-2 text-sm text-slate-500">New accounts are created with the User role.</p>
        {[
          ["name", "Full Name", "text", "name"],
          ["email", "Email", "email", "email"],
          ["password", "Password", "password", "new-password"],
          ["confirmPassword", "Confirm Password", "password", "new-password"]
        ].map(([name, title, type, autoComplete]) => (
          <div className="mt-4" key={name}>
            <label htmlFor={name} className="mb-1 block text-sm font-medium text-slate-700">{title}</label>
            <input id={name} type={type} autoComplete={autoComplete} {...register(name)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            {errors[name] && <p role="alert" className="mt-1 text-sm text-red-600">{errors[name].message}</p>}
          </div>
        ))}
        {submitError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
        <button type="submit" disabled={isSubmitting} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-60">
          {isSubmitting ? "Creating account..." : "Create Account"}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="font-semibold text-indigo-700 hover:underline">Sign in</Link></p>
      </form>
    </main>
  );
}

export default Register;
