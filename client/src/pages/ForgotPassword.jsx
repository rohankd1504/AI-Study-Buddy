import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../services/api";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;

    setSubmitting(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const result = await forgotPassword(email.trim());
      if (result.success) {
        setStatusMessage(
          result.message ||
            "If an account exists for that email, a password reset link has been sent."
        );
      } else {
        setErrorMessage(
          result.message || "Unable to send password reset email."
        );
      }
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-600 to-indigo-700 dark:from-slate-950 dark:to-indigo-950 flex items-center justify-center px-4 py-8 transition-colors">
      <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-700 rounded-2xl shadow-xl p-6 sm:p-8 w-full max-w-md transition-colors">
        <h1 className="text-2xl sm:text-3xl font-bold text-center text-gray-800 dark:text-slate-100">
          Forgot Password
        </h1>
        <p className="text-center text-sm text-gray-500 dark:text-slate-400 mt-2 mb-6">
          Enter your email and we&apos;ll send you a reset link (valid for 15 minutes).
        </p>

        {statusMessage && (
          <div className="mb-4 p-3 rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-sm">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 text-white rounded-lg p-3 font-medium hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="text-center mt-6 text-sm text-gray-600 dark:text-slate-400">
          Remembered your password?{" "}
          <Link
            to="/login"
            className="text-blue-600 dark:text-blue-400 font-semibold"
          >
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPassword;
