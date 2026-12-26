import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmail, resendVerification } from "../services/api";

function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState(token ? "verifying" : "error");
  const [message, setMessage] = useState(
    token ? "Verifying your email address..." : "Missing verification token."
  );

  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    const runVerification = async () => {
      try {
        const result = await verifyEmail(token);
        if (cancelled) return;
        if (result.success) {
          setStatus("success");
          setMessage(result.message || "Email verified successfully!");
        } else {
          setStatus("error");
          setMessage(result.message || "Invalid or expired verification link.");
        }
      } catch {
        if (cancelled) return;
        setStatus("error");
        setMessage("Unable to verify email right now. Please try again.");
      }
    };

    runVerification();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (!email.trim() || resending) return;

    setResending(true);
    setResendMessage("");

    try {
      const result = await resendVerification(email.trim());
      setResendMessage(
        result.message || "If an unverified account exists, a link was sent."
      );
    } catch {
      setResendMessage("Unable to send verification email right now.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-600 to-indigo-700 dark:from-slate-950 dark:to-indigo-950 flex items-center justify-center px-4 py-8 transition-colors">
      <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-700 rounded-2xl shadow-xl p-6 sm:p-8 w-full max-w-md transition-colors text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-slate-100">
          AI Study Buddy
        </h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1 mb-6">
          Email Verification
        </p>

        {status === "verifying" && (
          <div className="py-6">
            <div className="mx-auto w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gray-700 dark:text-slate-300">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-sm">
              {message}
            </div>
            <Link
              to="/login"
              className="block w-full bg-blue-600 text-white rounded-lg p-3 font-medium hover:bg-blue-700 transition"
            >
              Go to Login
            </Link>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-5 text-left">
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm text-center">
              {message}
            </div>

            <form onSubmit={handleResend} className="space-y-3">
              <p className="text-sm text-gray-600 dark:text-slate-400 text-center">
                Need a new verification link?
              </p>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={resending}
                className="w-full bg-blue-600 text-white rounded-lg p-3 font-medium hover:bg-blue-700 transition disabled:opacity-60 cursor-pointer"
              >
                {resending ? "Sending..." : "Resend Verification Email"}
              </button>
            </form>

            {resendMessage && (
              <p className="text-xs text-center text-blue-600 dark:text-blue-400">
                {resendMessage}
              </p>
            )}

            <p className="text-center text-sm text-gray-600 dark:text-slate-400">
              <Link
                to="/login"
                className="text-blue-600 dark:text-blue-400 font-semibold"
              >
                Back to Login
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default VerifyEmail;
