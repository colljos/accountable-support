import { NavLink, Navigate, Route, Routes, useMatch } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import ArticlePage from "./pages/ArticlePage";
import KnowledgeBase from "./pages/KnowledgeBase";
import Satisfaction from "./pages/Satisfaction";
import TicketDetail from "./pages/TicketDetail";
import TicketList from "./pages/TicketList";

// Each feature adds its own entry here.
const navItems = [
  { to: "/tickets", label: "Tickets" },
  { to: "/knowledge", label: "Knowledge base" },
  { to: "/dashboard", label: "Dashboard" },
];

export default function App() {
  // The satisfaction page is for the customer, so it has no side menu.
  const customerPage = useMatch("/satisfaction/*");
  if (customerPage) {
    return (
      <Routes>
        <Route path="/satisfaction/:number" element={<Satisfaction />} />
      </Routes>
    );
  }
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">
            Accountable <span className="brand-product">Support</span>
          </span>
        </div>
        <nav aria-label="Main">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className="nav-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/tickets" replace />} />
          <Route path="/tickets" element={<TicketList />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/knowledge" element={<KnowledgeBase />} />
          <Route path="/knowledge/:id" element={<ArticlePage />} />
          <Route path="/tickets/:number" element={<TicketDetail />} />
          <Route path="*" element={<Navigate to="/tickets" replace />} />
        </Routes>
      </main>
    </div>
  );
}
