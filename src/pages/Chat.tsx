import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatInput } from "@/components/ChatInput";
import { SuggestedPrompts } from "@/components/SuggestedPrompts";
import { useChat } from "@/hooks/useChat";
import { Bot } from "lucide-react";

const getWelcomeMessage = (role: "admin" | "applicant") => {
  if (role === "admin") {
    return "👋 Hello! I'm your AI-powered HR assistant for Initium Venture Solutions. I can help you manage vacancies, review candidates, analyze applications, and provide recruitment insights. What would you like to explore today?";
  }
  return "👋 Hi there! I'm your friendly recruitment assistant for Initium Venture Solutions. I can help you explore job opportunities, check your eligibility, understand application processes, and prepare for interviews. How can I assist you today?";
};

export default function Chat() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = searchParams.get("role") as "admin" | "applicant" | null;
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, isLoading, sendMessage, addWelcomeMessage } = useChat(role || "applicant");
  
  useEffect(() => {
    if (!role || (role !== "admin" && role !== "applicant")) {
      navigate("/");
    }
  }, [role, navigate]);
  
  useEffect(() => {
    if (role && messages.length === 0) {
      addWelcomeMessage(getWelcomeMessage(role));
    }
  }, [role, messages.length, addWelcomeMessage]);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  
  const handleLogout = () => {
    navigate("/");
  };
  
  if (!role) return null;
  
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header userRole={role} onLogout={handleLogout} />
      
      <main className="flex-1 container max-w-4xl py-6 flex flex-col">
        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto space-y-6 mb-6">
          {messages.length === 1 && (
            <div className="space-y-8 animate-slide-up">
              {/* Welcome section */}
              <div className="text-center space-y-4 py-8">
                <div className="w-20 h-20 rounded-2xl gradient-primary flex items-center justify-center mx-auto shadow-glow animate-float">
                  <Bot className="w-10 h-10 text-primary-foreground" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-foreground">
                    Initium Venture Solutions
                  </h2>
                  <p className="text-muted-foreground mt-1">
                    {role === "admin" 
                      ? "Your intelligent HR recruitment partner" 
                      : "Find your next career opportunity"}
                  </p>
                </div>
              </div>
              
              {/* First message */}
              <ChatMessage 
                role={messages[0].role} 
                content={messages[0].content} 
              />
              
              {/* Suggested prompts */}
              <div className="space-y-3">
                <p className="text-sm font-medium text-muted-foreground text-center">
                  Try asking about:
                </p>
                <SuggestedPrompts role={role} onSelect={sendMessage} />
              </div>
            </div>
          )}
          
          {messages.length > 1 && messages.map((message) => (
            <ChatMessage
              key={message.id}
              role={message.role}
              content={message.content}
            />
          ))}
          
          {isLoading && messages[messages.length - 1]?.role === "user" && (
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
                <Bot className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="bg-card border border-border/50 rounded-2xl rounded-tl-md px-5 py-4 shadow-sm">
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
        
        {/* Chat Input */}
        <div className="sticky bottom-0 bg-background pt-4">
          <ChatInput
            onSend={sendMessage}
            disabled={isLoading}
            placeholder={
              role === "admin" 
                ? "Ask about vacancies, candidates, or analytics..." 
                : "Ask about job openings, applications, or interviews..."
            }
          />
        </div>
      </main>
    </div>
  );
}
