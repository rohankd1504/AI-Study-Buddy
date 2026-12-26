import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../services/api";

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setErrorMessage("");
    setMessage("");

    if (!token) {
      setErrorMessage("Missing password reset token. Please request a new link.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const result = await resetPassword(token, password);
      if (result.success) {
        setDone(true);
        setMessage(
          result.message || "Password reset successfully! You can now log in."
        );
      } else {
        setErrorMessage(
          result.message || "Invalid or expired password reset link."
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
          Reset Password
        </h1>
        <p className="text-center text-sm text-gray-500 dark:text-slate-400 mt-2 mb-6">
          Choose a strong new password (8+ chars, uppercase, lowercase, and a number).
        </p>

        {done ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-sm text-center">
              {message}
            </div>
            <Link
              to="/login"
              className="block w-full bg-blue-600 text-white text-center rounded-lg p-3 font-medium hover:bg-blue-700 transition"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <>
            {errorMessage && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="password"
                placeholder="New password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <input
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 text-white rounded-lg p-3 font-medium hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Resetting..." : "Reset Password"}
              </button>
            </form>

            <p className="text-center mt-6 text-sm text-gray-600 dark:text-slate-400">
              <Link
                to="/forgot-password"
                className="text-blue-600 dark:text-blue-400 font-semibold"
              >
                Request a new link
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;
