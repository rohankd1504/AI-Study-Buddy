import { createContext, useState } from "react";

export const ChatContext = createContext();

function ChatProvider({ children }) {
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [chats, setChats] = useState([]);

  return (
    <ChatContext.Provider
     value={{
        chats,
        setChats,
        selectedChat,
        setSelectedChat,
        messages,
        setMessages,
        files,
        setFiles,
        }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export default ChatProvider;