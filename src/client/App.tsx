import React, { useState, useRef, useEffect } from "react";

interface Chat {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
}

interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: Date;
}

function App() {
  // Auth state
  const [user, setUser] = useState<{ id: number; username: string; isGuest?: boolean } | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "signup">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");

  // Chat state
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  
  // Model state
  const [selectedModel, setSelectedModel] = useState<string>("llama-3.1-8b-instant");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // 1. Initial Guest check / authentication
  useEffect(() => {
    const savedUser = localStorage.getItem("chat_user");
    const savedModel = localStorage.getItem("chat_model");
    if (savedModel) {
      setSelectedModel(savedModel);
    }

    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        loadChats(parsed.id);
      } catch (e) {
        initializeGuestSession();
      }
    } else {
      initializeGuestSession();
    }
  }, []);

  const initializeGuestSession = async () => {
    let guestUuid = localStorage.getItem("chat_guest_uuid");
    if (!guestUuid) {
      guestUuid = Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem("chat_guest_uuid", guestUuid);
    }

    try {
      const response = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestUuid }),
      });
      const data = await response.json();
      if (response.ok && data.user) {
        setUser(data.user);
        localStorage.setItem("chat_user", JSON.stringify(data.user));
        loadChats(data.user.id);
      }
    } catch (err) {
      console.error("Failed to initialize guest session:", err);
    }
  };

  // 2. Load chats list
  const loadChats = async (userId: number) => {
    try {
      const response = await fetch(`/api/chats?userId=${userId}`);
      if (response.status === 401) {
        handleLogout();
        return;
      }
      const data = await response.json();
      if (response.ok && data.chats) {
        setChats(data.chats);
      }
    } catch (err) {
      console.error("Error loading chats:", err);
    }
  };

  // 3. Load messages for active chat
  useEffect(() => {
    if (activeChatId !== null) {
      loadChatMessages(activeChatId);
    } else {
      setMessages([
        {
          id: "init",
          sender: "ai",
          text: "👋 Hey there, gamer! Looking for your next favorite game? Need a walkthrough? Or just want to talk games? I'm all ears!",
          timestamp: new Date(),
        },
      ]);
    }
  }, [activeChatId]);

  const loadChatMessages = async (chatId: number) => {
    try {
      const response = await fetch(`/api/chats/${chatId}/messages`);
      const data = await response.json();
      if (response.ok && data.messages) {
        const formatted: Message[] = data.messages.map((m: any) => [
          {
            id: `q-${m.id}`,
            sender: "user",
            text: m.query,
            timestamp: new Date(m.created_at),
          },
          {
            id: `r-${m.id}`,
            sender: "ai",
            text: m.response,
            timestamp: new Date(m.created_at),
          },
        ]).flat();
        setMessages(formatted);
      }
    } catch (err) {
      console.error("Error loading chat messages:", err);
    }
  };

  // 4. Send Message Flow
  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || !user) return;

    const tempUserMsg: Message = {
      id: Math.random().toString(36).substring(7),
      sender: "user",
      text: textToSend,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setInputValue("");
    setIsTyping(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          chatId: activeChatId,
          model: selectedModel,
          userId: user.id,
        }),
      });

      if (response.status === 401) {
        handleLogout();
        throw new Error("Your session is invalid or expired. Resuming guest session.");
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to get response");
      }

      const tempAiMsg: Message = {
        id: Math.random().toString(36).substring(7),
        sender: "ai",
        text: data.reply,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, tempAiMsg]);

      // If it was a new chat session, select it and refresh list
      if (data.chatId && data.chatId !== activeChatId) {
        setActiveChatId(data.chatId);
      }
      loadChats(user.id);
    } catch (error: any) {
      console.error("Error sending message:", error);
      const errorMsg: Message = {
        id: Math.random().toString(36).substring(7),
        sender: "ai",
        text: `Error: ${error.message || "Network error. Please try again."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  // 5. Delete Chat
  const handleDeleteChat = async (e: React.MouseEvent, chatId: number) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat session?")) return;

    try {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: "DELETE",
      });
      if (response.ok) {
        if (activeChatId === chatId) {
          setActiveChatId(null);
        }
        if (user) {
          loadChats(user.id);
        }
      }
    } catch (err) {
      console.error("Error deleting chat:", err);
    }
  };

  // 6. Login / Signup Actions
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const endpoint = authTab === "login" ? "/api/auth/login" : "/api/auth/register";
    const body: any = { username: authUsername, password: authPassword };
    if (authTab === "signup") {
      body.email = authEmail;
      if (user && user.isGuest) {
        body.guestUserId = user.id;
      }
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      if (!response.ok) {
        setAuthError(data.error || "Authentication failed");
        return;
      }

      const isMigrating = authTab === "signup" && user?.isGuest;

      setUser(data.user);
      localStorage.setItem("chat_user", JSON.stringify(data.user));
      setShowAuthModal(false);
      
      // Clear inputs
      setAuthUsername("");
      setAuthEmail("");
      setAuthPassword("");

      // Reload chats
      loadChats(data.user.id);
      
      // Only clear the active chat if we are logging in (not migrating guest session chats)
      if (!isMigrating) {
        setActiveChatId(null);
      }
    } catch (err) {
      setAuthError("Server connection failed. Try again.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("chat_user");
    setUser(null);
    setChats([]);
    setActiveChatId(null);
    initializeGuestSession();
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedModel(val);
    localStorage.setItem("chat_model", val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSendMessage(inputValue);
    }
  };

  const suggestions = [
    "Recommend a game",
    "How to play games on this platform?",
    "Give me a sci-fi game recommendation",
    "What are the rules of pixel adventure?",
    "Popular games",
    "Casual games suggestions",
  ];

  return (
    <div className="app-container">
      <div className="chat-card">
        {/* SIDEBAR */}
        <div className="chat-sidebar">
          <div className="sidebar-header">
            <button className="new-chat-btn" onClick={() => setActiveChatId(null)}>
              <span>+ New Chat</span>
            </button>
          </div>

          <div className="chats-list">
            {chats.map((chat) => (
              <div
                key={chat.id}
                className={`chat-item ${activeChatId === chat.id ? "active" : ""}`}
                onClick={() => setActiveChatId(chat.id)}
              >
                <div className="chat-item-title">{chat.title || "New Chat"}</div>
                <button
                  className="chat-item-delete"
                  onClick={(e) => handleDeleteChat(e, chat.id)}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
            ))}
          </div>

          <div className="sidebar-footer">
            <div className="user-profile-info">
              {user ? (
                <>
                  <div className="profile-username" title={user.username}>
                    {user.username}
                  </div>
                  <div className="profile-badge">
                    {user.isGuest ? "Guest Session" : "Registered"}
                  </div>
                  {user.isGuest ? (
                    <button className="auth-btn-link" onClick={() => { setShowAuthModal(true); setAuthTab("login"); }}>
                      Sign In / Register
                    </button>
                  ) : (
                    <button className="auth-btn-link" onClick={handleLogout}>
                      Sign Out
                    </button>
                  )}
                </>
              ) : (
                <button className="auth-btn-link" onClick={() => { setShowAuthModal(true); setAuthTab("login"); }}>
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        </div>

        {/* MAIN CHAT AREA */}
        <div className="chat-main">
          <div className="chat-header">
            <div className="ai-profile">
              <div className="avatar-glow">
                <img
                  src="/images/logo_new.webp"
                  alt="AI Avatar"
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />
              </div>
              <div className="bot-info">
                <h2>AI Assistant</h2>
                <div className="bot-status">
                  <span className="status-dot"></span> Online
                </div>
              </div>
            </div>

            {/* Model Selection */}
            <div className="model-selector-container">
              <span className="model-label">Model:</span>
              <select className="model-select" value={selectedModel} onChange={handleModelChange}>
                <option value="llama-3.1-8b-instant">llama-3.1 - Fast</option>
                <option value="llama-3.3-70b-versatile">llama-3.3 - Smart</option>
              </select>
            </div>
          </div>

          <div className="chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`message-row ${msg.sender}`}>
                <div className="message-bubble">{msg.text}</div>
              </div>
            ))}

            {isTyping && (
              <div className="message-row ai">
                <div className="message-bubble" style={{ padding: "12px 18px" }}>
                  <div className="typing-indicator">
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="suggestions-container">
            {suggestions.map((suggestion, index) => (
              <div
                key={index}
                className="suggestion-chip"
                onClick={() => handleSendMessage(suggestion)}
              >
                {suggestion}
              </div>
            ))}
          </div>

          <div className="chat-input-container">
            <div className="input-wrapper">
              <input
                type="text"
                className="chat-input"
                placeholder="Ask me something..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </div>
            <button className="send-button" onClick={() => handleSendMessage(inputValue)}>
              <span>Send</span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* AUTH MODAL OVERLAY */}
      {showAuthModal && (
        <div className="auth-overlay" onClick={() => setShowAuthModal(false)}>
          <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
            <div className="auth-tabs">
              <button
                className={`auth-tab ${authTab === "login" ? "active" : ""}`}
                onClick={() => { setAuthTab("login"); setAuthError(""); }}
              >
                Login
              </button>
              <button
                className={`auth-tab ${authTab === "signup" ? "active" : ""}`}
                onClick={() => { setAuthTab("signup"); setAuthError(""); }}
              >
                Sign Up
              </button>
            </div>

            <form className="auth-form" onSubmit={handleAuthSubmit}>
              <div className="form-group">
                <label>Username</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                />
              </div>

              {authTab === "signup" && (
                <div className="form-group">
                  <label>Email (Optional)</label>
                  <input
                    type="email"
                    className="form-input"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
              )}

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  className="form-input"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>

              {authError && <div className="auth-error">{authError}</div>}

              <button type="submit" className="auth-submit-btn">
                {authTab === "login" ? "Log In" : "Register"}
              </button>
            </form>

            <button className="guest-continue-btn" onClick={() => setShowAuthModal(false)}>
              Continue as Guest
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
