import { useState } from "react";
import { Link } from "react-router-dom";
import { registerUser, resendVerification } from "../services/api";

function Register() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [registered, setRegistered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMessage("");
    setStatusMessage("");

    try {
      const result = await registerUser(formData);

      if (result.success) {
        setRegistered(true);
        setStatusMessage(
          result.message ||
            "Account created! Please check your email to verify your account."
        );
      } else {
        setErrorMessage(result.message || "Unable to create account.");
      }
    } catch (error) {
      console.error(error);
      setErrorMessage("Something went wrong! Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!formData.email.trim() || resending) return;

    setResending(true);
    setErrorMessage("");

    try {
      const result = await resendVerification(formData.email.trim());
      setStatusMessage(
        result.message || "If an unverified account exists, a link was sent."
      );
    } catch {
      setErrorMessage("Unable to resend verification email.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-600 to-indigo-700 dark:from-slate-950 dark:to-indigo-950 flex items-center justify-center px-4 py-8 transition-colors">
      <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-700 rounded-2xl shadow-xl p-6 sm:p-8 w-full max-w-md transition-colors">

        <h1 className="text-3xl font-bold text-center text-gray-800 dark:text-slate-100">
          AI Study Buddy
        </h1>

        <p className="text-center text-gray-500 dark:text-slate-400 mt-2 mb-6">
          {registered ? "Verify your email" : "Create your account"}
        </p>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
            {errorMessage}
          </div>
        )}

        {registered ? (
          <div className="space-y-4 text-center">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-sm">
              {statusMessage}
            </div>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="w-full border border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400 rounded-lg p-3 font-medium hover:bg-blue-50 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
            >
              {resending ? "Sending..." : "Resend Verification Email"}
            </button>
            <Link
              to="/login"
              className="block w-full bg-blue-600 text-white rounded-lg p-3 font-medium hover:bg-blue-700 transition"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <input
              type="email"
              name="email"
              placeholder="Email"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <input
              type="password"
              name="password"
              placeholder="Password (8+ chars, A-Z, a-z, 0-9)"
              value={formData.password}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white p-3 rounded-lg font-medium hover:bg-blue-700 transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        )}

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