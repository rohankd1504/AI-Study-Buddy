import { useContext, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";
import {
  createChat,
  sendMessage,
  renameChat,
  uploadFile,
  getMessages,
  getFiles,
} from "../services/api";

function ChatInput() {
  const { token } = useContext(AuthContext);
const {
  setChats,
  selectedChat,
  setSelectedChat,
  setMessages,
  setFiles,
} = useContext(ChatContext);

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef(null);

  const handleSend = async () => {
    if (!message.trim()) return;

    if (sending) return;

    setSending(true);

    let currentChat = selectedChat;

    try {
      // Auto create chat if none is selected
      if (!currentChat) {
        const chatResult = await createChat(token);

        if (!chatResult.success) {
          alert(chatResult.message || "Unable to create chat.");
          return;
        }

        currentChat = chatResult.chat;

        setSelectedChat(currentChat);
        setChats((prev) => [currentChat, ...prev]);
      }

      // Send message
      const result = await sendMessage(
        token,
        currentChat._id,
        message
      );

      if (result.success) {
        // Reload latest messages from MongoDB
        const latest = await getMessages(token, currentChat._id);

        if (latest.success) {
          setMessages(latest.messages);
        }

        // Auto rename the chat after first message
        if (currentChat.title === "New Chat") {
          const title =
            message.length > 30
              ? message.substring(0, 30) + "..."
              : message;

          const renameResult = await renameChat(
            token,
            currentChat._id,
            title
          );

          if (renameResult.success) {
            setChats((prevChats) =>
              prevChats.map((chat) =>
                chat._id === currentChat._id
                  ? { ...chat, title }
                  : chat
              )
            );

            currentChat = {
              ...currentChat,
              title,
            };

            setSelectedChat(currentChat);
          }
        }

        setMessage("");
      } else {
        alert(result.message || "Unable to send message.");
      }
    } catch (error) {
      console.error(error);
      alert("Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (event) => {
  const file = event.target.files[0];

  if (!file) return;

let currentChat = selectedChat;

if (!currentChat) {
  try {
    const chatResult = await createChat(token);

    if (!chatResult.success) {
      alert("Unable to create chat.");
      return;
    }

    currentChat = chatResult.chat;

    setSelectedChat(currentChat);

    setChats((prev) => [currentChat, ...prev]);

  } catch (error) {
    console.error(error);
    return;
  }
}

  try {
    const result = await uploadFile(
      token,
      currentChat._id,
      file
    );

    if (result.success) {
      const [latestMessages, latestFiles] = await Promise.all([
        getMessages(token, currentChat._id),
        getFiles(token, currentChat._id),
      ]);

      if (latestMessages.success) {
        setMessages(latestMessages.messages);
      }
      if (latestFiles.success) {
        setFiles(latestFiles.files);
      }

      alert(`${result.file.originalName} uploaded successfully!`);
    } else {
      alert(result.message);
    }
  } catch (error) {
    console.error(error);
    alert("Upload failed.");
  }

  event.target.value = "";
};

  return (
  <div className="border-t border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-900 p-2.5 sm:p-4 md:p-5 transition-colors shrink-0">
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-gray-200 dark:border-slate-700 flex items-center gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-3">

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: "none" }}
        accept=".pdf"
        onChange={handleFileUpload}
      />

      {/* Upload Button */}
      <button
        onClick={() => fileInputRef.current?.click()}
        className="text-xl sm:text-2xl hover:scale-110 transition cursor-pointer shrink-0 p-1"
        title="Upload PDF"
        aria-label="Upload PDF"
      >
        📎
      </button>

      {/* Message Input */}
      <input
        type="text"
        placeholder="Ask anything about your study material..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            handleSend();
          }
        }}
        className="flex-1 min-w-0 bg-transparent outline-none text-sm sm:text-base text-gray-700 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-400"
      />

      {/* Send Button */}
      <button
        onClick={handleSend}
        disabled={sending}
        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:scale-105 transition-all duration-300 text-white rounded-full w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center disabled:opacity-50 shrink-0 cursor-pointer"
        aria-label="Send message"
      >
        {sending ? "..." : "➤"}
      </button>

    </div>
  </div>
);
}

export default ChatInput;