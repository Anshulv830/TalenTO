import React, { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../context/Auth";
import { setMeta } from "../../lib/util";
import { Alert, Loading } from "../../components/ui";
import Candidate from "./Candidate";
import Employer from "./Employer";
import Admin from "./Admin";

export default function Dashboard() {
  const { session, profile, loading, signOut } = useAuth();
  useEffect(() => setMeta({ title: "Dashboard | TalenTO Resourcing" }), []);

  if (loading) return <Loading text="Loading your dashboard…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: "/dashboard" }} />;
  if (!profile) return <div className="page"><div className="container narrow"><Alert type="info">Setting up your profile… If this stays for more than a few seconds, please refresh the page.</Alert></div></div>;
  if (!profile.is_active) return (
    <div className="page"><div className="container narrow">
      <Alert type="error">This account has been deactivated. Please <Link className="link-btn" to="/contact">contact us</Link>.</Alert>
      <button className="btn navy" onClick={signOut}>Sign out</button>
    </div></div>
  );

  if (profile.role === "admin") return <Admin />;
  if (profile.role === "employer") return <Employer />;
  return <Candidate />;
}
