"use client";

import { useEffect, useState } from "react";
import { AdminCatalog } from "@/components/admin-catalog";
import { VendorShowCreate } from "@/components/vendor-show-create";
import { readSession, type AuthSession } from "@/lib/api";
import { adminConsoleSurface } from "@/lib/vendor-show-create";

export default function AdminPage() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    setSession(readSession());
    setReady(true);
    const sync = () => setSession(readSession());
    window.addEventListener("storage", sync);
    window.addEventListener("bobal:session", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("bobal:session", sync);
    };
  }, []);

  if (!ready) {
    return (
      <main id="main-content" className="admin-page">
        <section className="admin-auth-notice">
          <h1>Admin</h1>
          <p>Checking your session…</p>
        </section>
      </main>
    );
  }

  if (adminConsoleSurface(session) === "vendor-create") {
    return <VendorShowCreate />;
  }

  return <AdminCatalog />;
}
