import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import ArticlePage from "./pages/ArticlePage";
import KnowledgeBase from "./pages/KnowledgeBase";
import TicketDetail from "./pages/TicketDetail";
import TicketList from "./pages/TicketList";

// Each feature adds its own entry here.
const navItems = [{ to: "/tickets", label: "Tickets" },
  { to: "/knowledge", label: "Knowledge base" },
];

export default function App() {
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
          <Route path="/knowledge" element={<KnowledgeBase />} />
          <Route path="/knowledge/:id" element={<ArticlePage />} />
          <Route path="/tickets/:number" element={<TicketDetail />} />
          <Route path="*" element={<Navigate to="/tickets" replace />} />
        </Routes>
      </main>
    </div>
  );
}
