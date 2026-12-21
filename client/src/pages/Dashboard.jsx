import { useState } from "react";
import TopNavbar from "../components/TopNavbar";
import Sidebar from "../components/Sidebar";
import ChatWindow from "../components/ChatWindow";
import ChatInput from "../components/ChatInput";

function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="h-[100dvh] flex flex-col bg-gray-100 dark:bg-slate-950 transition-colors overflow-hidden">

      {/* Top Navigation */}
      <TopNavbar onOpenSidebar={() => setSidebarOpen(true)} />

      {/* Main Content */}
      <div className="relative flex flex-1 overflow-hidden">

        {/* Sidebar (drawer on mobile, static on md+) */}
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Right Side */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">

          {/* Chat Window */}
          <ChatWindow />

          {/* Chat Input */}
          <ChatInput />

        </div>

      </div>

    </div>
  );
}

export default Dashboard;