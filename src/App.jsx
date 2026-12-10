import React, { Suspense, lazy } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { ConfigBanner, Footer, Header, ScrollManager, WhatsAppButton, BottomNav } from "./components/Layout";
import { ErrorBoundary, Loading } from "./components/ui";
import { Toaster } from "./components/Toast";
import { InternshipPopup } from "./components/Internship";
import Internship from "./pages/Internship";
import { BackToTop, ScrollProgress } from "./lib/motion.jsx";
import Home from "./pages/Home";
import Jobs from "./pages/Jobs";
import JobDetail from "./pages/JobDetail";
import Services from "./pages/Services";
import Employers from "./pages/Employers";
import { Login, Forgot, Reset } from "./pages/Auth";
import { About, Contact, Faq, Legal, NotFound } from "./pages/Static";

const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <ScrollProgress />
      <ScrollManager />
      <Header />
      <ErrorBoundary key={pathname}>
      <Suspense fallback={<Loading />}>
        <div key={pathname} className="page-enter">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/internship" element={<Internship />} />
          <Route path="/services" element={<Services />} />
          <Route path="/employers" element={<Employers />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/privacy" element={<Legal slug="privacy" />} />
          <Route path="/terms" element={<Legal slug="terms" />} />
          <Route path="/refund" element={<Legal slug="refund" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </div>
      </Suspense>
      </ErrorBoundary>
      <Footer />
      <WhatsAppButton />
      <BottomNav />
      <BackToTop />
      <ConfigBanner />
      <Toaster />
      <InternshipPopup />
    </>
  );
}
