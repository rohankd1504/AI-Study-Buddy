import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import {
  createChat,
  getChats,
  deleteChat,
  renameChat,
} from "../services/api";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";

function Sidebar({ isOpen = false, onClose = () => {} }) {
  const { token, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const {
  chats,
  setChats,
  selectedChat,
  setSelectedChat,
} = useContext(ChatContext);

  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(null);

  const handleAuthFailure = (result) => {
    if (
      result?.message === "Not authorized" ||
      result?.message === "No token provided"
    ) {
      logout();
      navigate("/login", { replace: true });
      return true;
    }
    return false;
  };

  // Load chats when component opens
useEffect(() => {
  if (token) {
    loadChats();
  }
}, [token]);

  const loadChats = async () => {
    try {
      const result = await getChats(token);

      if (result.success) {
        setChats(result.chats);
      } else {
        handleAuthFailure(result);
      }
    } catch (error) {
      console.error(error);
    }
  };

const handleNewChat = async () => {
  try {
    const result = await createChat(token);

    if (result.success) {
      setSelectedChat(result.chat);
      loadChats();
      onClose();
    } else if (!handleAuthFailure(result)) {
      alert(result.message || "Unable to create chat.");
    }
  } catch (error) {
    console.error(error);
    alert("Unable to create chat.");
  }
};
const handleDeleteChat = async (chatId) => {
  const confirmDelete = window.confirm(
    "Are you sure you want to delete this chat?"
  );

  if (!confirmDelete) return;

  try {
    const result = await deleteChat(token, chatId);

    if (result.success) {
      setChats((prev) =>
        prev.filter((chat) => chat._id !== chatId)
      );

      if (selectedChat?._id === chatId) {
        setSelectedChat(null);
      }
    }
  } catch (error) {
    console.error(error);
  }
};
const handleRenameChat = async (chat) => {
  const newTitle = prompt(
    "Enter new chat name:",
    chat.title
  );

  if (!newTitle || newTitle.trim() === "") return;

  try {
    const result = await renameChat(
      token,
      chat._id,
      newTitle
    );

    if (result.success) {
      setChats((prev) =>
        prev.map((c) =>
          c._id === chat._id
            ? { ...c, title: newTitle }
            : c
        )
      );

      if (selectedChat?._id === chat._id) {
        setSelectedChat({
          ...selectedChat,
          title: newTitle,
        });
      }
    }
  } catch (error) {
    console.error(error);
  }
};

  const filteredChats = chats.filter((chat) =>
    (chat.title || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-700 h-full flex flex-col transition-transform duration-200 ease-out md:static md:translate-x-0 md:z-auto md:shrink-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >

        {/* Mobile close header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-1 md:hidden">
          <span className="font-bold text-gray-800 dark:text-slate-100">Your Chats</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close chats menu"
          >
            ✕
          </button>
        </div>

      {/* New Chat */}
      <div className="p-4 border-b border-gray-200 dark:border-slate-700">
        <button
          onClick={handleNewChat}
          className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 transition cursor-pointer font-medium"
        >
          ➕ New Chat
        </button>
      </div>

      {/* Search */}
      <div className="p-4">
        <input
          type="text"
          placeholder="Search chats..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">

        <h3 className="text-gray-500 dark:text-slate-400 text-sm px-2 mb-2">
          Chats
        </h3>

        {filteredChats.length === 0 ? (
          <p className="text-gray-400 dark:text-slate-500 px-2 text-sm">
            {search.trim() ? "No matching chats" : "No chats yet"}
          </p>
        ) : (
        filteredChats.map((chat) => (
  <div
    key={chat._id}
    className={`flex items-center justify-between p-3 rounded-lg transition ${
      selectedChat?._id === chat._id
        ? "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
        : "text-gray-800 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800"
    }`}
  >
    <div
      className="cursor-pointer flex-1 min-w-0 truncate"
      onClick={() => {
        setSelectedChat(chat);
        onClose();
      }}
    >
      💬 {chat.title}
    </div>

    <div className="relative">
  <button
    onClick={() =>
      setMenuOpen(
        menuOpen === chat._id ? null : chat._id
      )
    }
    className="px-2 text-lg cursor-pointer"
  >
    ⋮
  </button>

  {menuOpen === chat._id && (
    <div className="absolute right-0 mt-2 w-36 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-slate-100 rounded-lg shadow-lg z-50">

      <button
        onClick={() => {
          handleRenameChat(chat);
          setMenuOpen(null);
        }}
        className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-t-lg"
      >
        ✏️ Rename
      </button>

      <button
        onClick={() => {
          handleDeleteChat(chat._id);
          setMenuOpen(null);
        }}
        className="w-full text-left px-4 py-2 text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-b-lg"
      >
        🗑️ Delete
      </button>

    </div>
  )}
</div>
  </div>
))
        )}

      </div>

    </aside>
    </>
  );
}

export default Sidebar;