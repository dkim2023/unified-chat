"use client";

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { MonitorSmartphone, Send, Search, CheckCircle2, MessageSquare, AtSign, Clock } from 'lucide-react';
import { format } from 'date-fns';

type Message = {
  id: string;
  rawChatId: any;
  platform: 'whatsapp' | 'telegram';
  type: 'dm' | 'mention';
  groupName: string | null;
  sender: string;
  text: string;
  timestamp: number;
};

export default function Dashboard() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [toastMessage, setToastMessage] = useState<{text: string; isError: boolean} | null>(null);
  
  const showToast = (text: string, isError = false) => {
      setToastMessage({ text, isError });
      setTimeout(() => setToastMessage(null), 4000);
  };
  
  const socketRef = useRef<Socket | null>(null);

  // Load persisted messages from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('unified-messages');
      if (saved) {
        try {
          setMessages(JSON.parse(saved));
        } catch (e) {}
      }
    }
  }, []);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined' && messages.length > 0) {
      localStorage.setItem('unified-messages', JSON.stringify(messages));
    }
  }, [messages]);

  useEffect(() => {
    // Connect to the Node.js backend using environment variable or fallback to IP
    const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || `http://${currentHost}:3001`;
    const socket = io(backendUrl);
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('replySuccess', (msg: string) => {
      showToast(msg, false);
    });

    socket.on('replyError', (msg: string) => {
      showToast(msg, true);
    });

    socket.on('chatEvent', (msg: Message) => {
      // Add new message to the top of the feed
      setMessages(prev => [msg, ...prev]);
      
      // Attempt to fire a native browser notification!
      if (typeof window !== "undefined" && "Notification" in window) {
          if (Notification.permission === 'granted') {
              new Notification(`New ${msg.type === 'dm' ? 'DM' : 'Tag'} on ${msg.platform}`, {
                  body: msg.text.substring(0, 60) + "...",
              });
          }
      }
    });

    // Make sure we securely ask for push notification permission
    if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleReply = () => {
      if (!selectedMessage || !replyText.trim() || !socketRef.current) return;
      
      // Dispatch the reply exactly where we want it to go!
      socketRef.current.emit('reply', { originalMessage: selectedMessage, replyText: replyText });
      
      setReplyText("");
  };

  return (
    <div className="flex h-screen w-full bg-[#0E1117] text-white font-sans overflow-hidden relative overscroll-none sm:overscroll-auto">
      {/* Toast Notification */}
      {toastMessage && (
          <div className={`absolute top-6 right-6 px-6 py-4 rounded-xl shadow-2xl border flex items-center gap-3 z-50 transform transition-all animate-bounce ${toastMessage.isError ? 'bg-red-500/10 border-red-500 text-red-500' : 'bg-emerald-500/10 border-emerald-500 text-emerald-400'}`}>
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-semibold">{toastMessage.text}</span>
          </div>
      )}
      
      {/* Sidebar: Message Feed (Hidden on mobile if a message is selected) */}
      <aside className={`w-full md:w-80 border-r border-[#2D333B] flex-col bg-[#161B22] ${selectedMessage ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-[#2D333B] flex justify-between items-center bg-gradient-to-r from-[#161B22] to-[#21262d]">
          <h1 className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
            Unified Inbox
          </h1>
          <div className="flex gap-2 items-center">
            <span className="relative flex h-3 w-3">
              {isConnected && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
              <span className={`relative inline-flex rounded-full h-3 w-3 ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500 opacity-60">
              <CheckCircle2 className="h-12 w-12 mb-3" />
              <p className="text-sm font-medium">Inbox zero</p>
              <p className="text-xs mt-1 text-center px-6">Waiting for someone to DM you or tag you on WA/TG to appear here...</p>
            </div>
          ) : (
            messages.map((msg, idx) => (
               // Render each beautiful message card
              <div 
                key={idx} 
                onClick={() => setSelectedMessage(msg)}
                className={`p-4 border-b border-[#2D333B] cursor-pointer hover:bg-[#21262D] transition-colors ${selectedMessage?.id === msg.id ? 'bg-[#21262D] border-l-4 border-l-blue-500' : 'border-l-4 border-l-transparent'}`}
              >
                <div className="flex justify-between items-start mb-1">
                  <div className="flex items-center gap-2">
                     {msg.platform === 'whatsapp' ? (
                         <div className="bg-emerald-500/20 text-emerald-400 p-1.5 rounded">
                             <MessageSquare className="h-3 w-3" />
                         </div>
                     ) : (
                         <div className="bg-blue-500/20 text-blue-400 p-1.5 rounded">
                             <Send className="h-3 w-3" />
                         </div>
                     )}
                     <span className="font-semibold text-sm truncate max-w-[120px]">{msg.sender}</span>
                  </div>
                  <span className="text-[10px] text-gray-500 font-medium">
                     {format(new Date(msg.timestamp), 'h:mm a')}
                  </span>
                </div>
                {msg.groupName && (
                   <p className="text-[11px] text-gray-400 mb-2 truncate bg-[#0D1117] inline-block px-2 py-0.5 rounded-full border border-[#30363D]">
                      {msg.groupName}
                   </p>
                )}
                <p className="text-sm text-gray-300 line-clamp-2 leading-relaxed">
                  {msg.type === 'mention' && <span className="text-blue-400 font-semibold mr-1">@You</span>}
                  {msg.text}
                </p>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Content Area: Message Details & Reply Box (Hidden on mobile if NO message is selected) */}
      <main className={`flex-1 flex-col bg-[#0D1117] ${!selectedMessage ? 'hidden md:flex' : 'flex'}`}>
        {selectedMessage ? (
          <>
            <header className="p-4 md:p-6 border-b border-[#2D333B] bg-[#161B22] flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-3">
                   {/* Mobile Back Button */}
                   <button 
                     onClick={() => setSelectedMessage(null)}
                     className="md:hidden bg-white/10 hover:bg-white/20 p-2 rounded-xl transition-all"
                   >
                     &larr;
                   </button>
                   <div>
                       <h2 className="text-xl md:text-2xl font-bold tracking-tight truncate max-w-[150px] md:max-w-none">{selectedMessage.sender}</h2>
                   <div className="flex items-center gap-3 mt-2 text-xs text-gray-400 font-medium">
                     <span className="flex items-center gap-1 uppercase tracking-wider text-white px-2 py-0.5 rounded bg-white/5">
                        <MonitorSmartphone className="h-3 w-3" /> {selectedMessage.platform}
                     </span>
                     <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(selectedMessage.timestamp), 'PPp')}</span>
                     {selectedMessage.groupName && <span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> {selectedMessage.groupName}</span>}
                   </div>
                </div>
                <div className="hidden md:flex px-3 py-1.5 rounded-lg bg-[#21262D] border border-[#30363D] text-xs font-semibold uppercase tracking-wider items-center gap-1 shadow-sm">
                   {selectedMessage.type === 'dm' ? <MessageSquare className="h-3.5 w-3.5 text-orange-400"/> : <AtSign className="h-3.5 w-3.5 text-blue-400"/>}
                   {selectedMessage.type}
                </div>
            </header>
            
            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
               <div className="max-w-3xl mx-auto space-y-6">
                   <div className="bg-[#161B22] border border-[#30363D] p-6 rounded-xl shadow-lg ring-1 ring-white/5 relative">
                       <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-emerald-500 rounded-t-xl"></div>
                       <p className="text-[15px] whitespace-pre-wrap leading-relaxed text-gray-300">
                           {selectedMessage.text}
                       </p>
                   </div>
               </div>
            </div>

            <footer className="p-6 bg-[#161B22] border-t border-[#2D333B]">
               <div className="max-w-3xl mx-auto relative group">
                  <textarea 
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type your reply to be sent via the backend..."
                    className="w-full bg-[#0D1117] border border-[#30363D] rounded-xl p-4 pr-16 resize-none focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all custom-scrollbar placeholder-gray-600 text-[15px] shadow-inner"
                    rows={3}
                  />
                  <button 
                    onClick={handleReply}
                    disabled={!replyText.trim()}
                    className="absolute bottom-4 right-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2.5 rounded-lg transition-all shadow-md active:scale-95 flex items-center justify-center h-10 w-10"
                  >
                    <Send className="h-4 w-4 ml-0.5" />
                  </button>
               </div>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
             <div className="p-4 bg-[#161B22] rounded-full border border-[#2D333B] shadow-lg mb-4 ring-1 ring-white/5">
                <MonitorSmartphone className="h-10 w-10 text-emerald-500 drop-shadow-md" />
             </div>
             <h2 className="text-2xl font-bold text-gray-300">Unified Workspace</h2>
             <p className="mt-3 text-gray-500 max-w-sm text-center leading-relaxed text-sm">
                Select an incoming alert from your feeds sidebar on the left to view the full message context and send a reply directly via your linked accounts.
             </p>
          </div>
        )}
      </main>
    </div>
  );
}
