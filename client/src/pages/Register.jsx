import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../services/api";

function Register() {
    const navigate = useNavigate();

const [formData, setFormData] = useState({
  name: "",
  email: "",
  password: "",
});

const handleChange = (e) => {
  setFormData({
    ...formData,
    [e.target.name]: e.target.value,
  });
};
const handleSubmit = async (e) => {
  e.preventDefault();

  try {
    const result = await registerUser(formData);

    if (result.success) {
      alert("Registration Successful!");
      navigate("/login");
    } else {
      alert(result.message);
    }
  } catch (error) {
    alert("Something went wrong!");
    console.error(error);
  }
};
  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-600 to-indigo-700 dark:from-slate-950 dark:to-indigo-950 flex items-center justify-center px-4 transition-colors">
      <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-700 rounded-2xl shadow-xl p-8 w-full max-w-md transition-colors">

        <h1 className="text-3xl font-bold text-center text-gray-800 dark:text-slate-100">
          AI Study Buddy
        </h1>

        <p className="text-center text-gray-500 dark:text-slate-400 mt-2 mb-6">
          Create your account
        </p>

       <form onSubmit={handleSubmit} className="space-y-4">

     <input
  type="text"
  name="name"
  placeholder="Full Name"
  value={formData.name}
  onChange={handleChange}
  className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
/>

       <input
  type="email"
  name="email"
  placeholder="Email"
  value={formData.email}
  onChange={handleChange}
  className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
/>

      <input
  type="password"
  name="password"
  placeholder="Password"
  value={formData.password}
  onChange={handleChange}
  className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
/>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 transition cursor-pointer"
          >
            Create Account
          </button>

        </form>

        <p className="text-center mt-6 text-gray-600 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-blue-600 dark:text-blue-400 font-semibold"
          >
            Login
          </Link>
        </p>

      </div>
    </div>
  );
}

export default Register;