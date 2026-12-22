import React, { useContext, useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";
import { getMessages, getFiles } from "../services/api";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

// Safely render literal <br> tags emitted by LLMs inside table cells
// without enabling raw HTML (preserves XSS protection).
const renderWithLineBreaks = (children) =>
  React.Children.toArray(children).flatMap((child, idx) => {
    if (typeof child !== "string") return child;
    const parts = child.split(/<br\s*\/?>/i);
    if (parts.length === 1) return child;
    return parts.flatMap((part, i) =>
      i < parts.length - 1
        ? [part, <br key={`br-${idx}-${i}`} />]
        : [part]
    );
  });

function ChatWindow() {
  const { token } = useContext(AuthContext);

  const {
  selectedChat,
  messages,
  setMessages,
  files,
  setFiles,
} = useContext(ChatContext);

  useEffect(() => {
  if (selectedChat) {
    loadMessages();
    loadFiles();
  } else {
    setMessages([]);
    setFiles([]);
  }
}, [selectedChat]);

  const loadMessages = async () => {
    try {
      const result = await getMessages(
        token,
        selectedChat._id
      );

      if (result.success) {
        setMessages(result.messages);
      }
    } catch (error) {
      console.error(error);
    }
  };
  const loadFiles = async () => {
  try {
    const result = await getFiles(
      token,
      selectedChat._id
    );

    if (result.success) {
      setFiles(result.files);
    }
  } catch (error) {
    console.error(error);
  }
};

  if (!selectedChat) {
    return (
      <main className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-slate-950 transition-colors px-4">
        <div className="text-center max-w-md">
          <h2 className="text-3xl sm:text-4xl font-bold text-blue-600 dark:text-blue-400 mb-3">
            🤖 AI Study Buddy
          </h2>

          <p className="text-sm sm:text-base text-gray-600 dark:text-slate-400">
            Create or select a chat to begin.
          </p>
        </div>
      </main>
    );
  }

  return (
   <main className="flex-1 flex flex-col bg-gray-50 dark:bg-slate-950 overflow-hidden transition-colors min-w-0">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 px-4 py-3 md:px-6 md:py-4 shrink-0">
        <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 dark:text-slate-100 truncate">
          💬 {selectedChat.title}
        </h2>
      </div>
      {/* Uploaded Files */}
{files.length > 0 && (
  <div className="bg-gray-100 dark:bg-slate-900/70 px-4 py-2.5 md:px-6 md:py-3 border-b border-gray-200 dark:border-slate-700 shrink-0">
    <h3 className="text-xs sm:text-sm font-semibold mb-1.5 text-gray-900 dark:text-slate-200">
      Uploaded Files
    </h3>

    <div className="flex flex-wrap gap-2">
      {files.map((file) => (
        <div
          key={file._id}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg px-2.5 py-1 max-w-full"
        >
          <span className="shrink-0">📄</span>
          <span className="truncate">{file.originalName}</span>
        </div>
      ))}
    </div>
  </div>
)}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-6 space-y-3 sm:space-y-4 min-h-0">

        {messages.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-slate-400 mt-16 px-4 text-sm sm:text-base">
            <p>No messages yet.</p>
            <p>Start asking questions about your study material.</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg._id}
              className={`flex ${
                msg.sender === "user"
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[82%] md:max-w-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl overflow-x-auto break-words ${
                  msg.sender === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-slate-100"
                }`}
              >
                {msg.type === "file" ? (
                  <div className="flex items-center gap-3">
                    <span className="text-2xl shrink-0">📄</span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm break-all">
                        {msg.fileId?.originalName || "Uploaded file"}
                      </p>
                      {msg.fileId?.fileSize ? (
                        <p className="text-xs opacity-80">
                          {(msg.fileId.fileSize / 1024).toFixed(1)} KB
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                <div
                  className={`prose prose-sm max-w-none ${
                    msg.sender === "user"
                      ? "prose-invert"
                      : "dark:prose-invert"
                  }`}
                >
  <ReactMarkdown
  remarkPlugins={[remarkGfm, remarkMath]}
  rehypePlugins={[rehypeKatex]}
  components={{
    table: ({ children }) => (
      <div className="overflow-x-auto my-4">
        <table className="w-full border-collapse border border-gray-300 dark:border-slate-600 rounded-lg overflow-hidden">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-blue-600 text-white">
        {children}
      </thead>
    ),
    th: ({ children }) => (
      <th className="border border-gray-300 dark:border-slate-600 px-3 py-2 text-left font-semibold whitespace-nowrap">
        {renderWithLineBreaks(children)}
      </th>
    ),
    td: ({ children }) => (
      <td className="border border-gray-300 dark:border-slate-600 px-3 py-2">
        {renderWithLineBreaks(children)}
      </td>
    ),
  }}
>
  {msg.content}
</ReactMarkdown>
</div>
                )}
              </div>
            </div>
          ))
        )}

      </div>

    </main>
  );
}

export default ChatWindow;