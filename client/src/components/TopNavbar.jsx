import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { ThemeContext } from "../context/ThemeContext";
import { useNavigate } from "react-router-dom";

function TopNavbar({ onOpenSidebar }) {
  const { logout } = useContext(AuthContext);
  const { darkMode, toggleTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="flex items-center justify-between gap-2 h-16 md:h-20 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 px-3 sm:px-6 shadow-sm transition-colors shrink-0">

      {/* Left: Mobile menu button */}
      <div className="flex items-center min-w-0 md:w-28">
        <button
          onClick={onOpenSidebar}
          className="md:hidden p-2 rounded-lg text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label="Open chats menu"
          title="Chats"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Center Logo */}
      <div className="text-center select-none min-w-0 truncate">
        <h1 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-wide bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 dark:from-blue-400 dark:via-indigo-400 dark:to-purple-400 bg-clip-text text-transparent truncate">
          🧠 AI Study Buddy
        </h1>

        <p className="hidden sm:block text-xs text-gray-500 dark:text-slate-400 tracking-wider">
          Learn • Practice • Master
        </p>
      </div>

      {/* Right */}
      <div className="flex items-center justify-end gap-2 sm:gap-4 shrink-0 md:w-28">
        <button
          onClick={toggleTheme}
          className="text-xl sm:text-2xl hover:scale-110 transition duration-300 cursor-pointer p-1"
          title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {darkMode ? "☀️" : "🌙"}
        </button>

        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white font-semibold px-3 py-1.5 sm:px-5 sm:py-2 text-sm sm:text-base rounded-xl shadow-md transition-all duration-300 hover:scale-105 cursor-pointer"
        >
          Logout
        </button>
      </div>
    </header>
  );
}

export default TopNavbar;