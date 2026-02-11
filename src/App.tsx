import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Chat from "./pages/Chat";
import Auth from "./pages/Auth";
import AdminDashboard from "./pages/AdminDashboard";
import Vacancies from "./pages/Vacancies";
import VacancyDetail from "./pages/VacancyDetail";
import VacancyManagement from "./pages/VacancyManagement";
import Applications from "./pages/Applications";
import CandidatePortal from "./pages/CandidatePortal";
import CandidateSettings from "./pages/CandidateSettings";
import Interviews from "./pages/Interviews";
import Analytics from "./pages/Analytics";
import TeamManagement from "./pages/TeamManagement";
import EmailTemplates from "./pages/EmailTemplates";
import AccessLogs from "./pages/AccessLogs";
import SecurityDashboard from "./pages/SecurityDashboard";
import EmailDeliveryTracking from "./pages/EmailDeliveryTracking";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/vacancies" element={<Vacancies />} />
          <Route path="/vacancy/:id" element={<VacancyDetail />} />
          <Route path="/manage-vacancies" element={<VacancyManagement />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/portal" element={<CandidatePortal />} />
          <Route path="/settings" element={<CandidateSettings />} />
          <Route path="/interviews" element={<Interviews />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/team" element={<TeamManagement />} />
          <Route path="/email-templates" element={<EmailTemplates />} />
          <Route path="/access-logs" element={<AccessLogs />} />
          <Route path="/security" element={<SecurityDashboard />} />
          <Route path="/email-tracking" element={<EmailDeliveryTracking />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
