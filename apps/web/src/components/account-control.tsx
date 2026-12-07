"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, readSession, type AuthSession } from "@/lib/api";

export function AccountControl() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    setSession(readSession());
    const sync = () => setSession(readSession());
    window.addEventListener("storage", sync);
    window.addEventListener("bobal:session", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("bobal:session", sync);
    };
  }, []);

  if (!session) {
    return (
      <Link
        className="inline-flex h-14 w-[145px] shrink-0 items-center justify-center rounded-bobal bg-bobal-orange font-poppins text-[20px] font-medium text-white hover:bg-[#e4570c]"
        href="/signin"
      >
        Sign in
      </Link>
    );
  }

 
  return (
    <div className="inline-flex shrink-0 items-center gap-2.5 font-poppins text-sm font-medium text-white">
    
        {session.user?.name=="Bobal Admin"?<Link href="/admin">{session.user?.name}</Link> : <span className="max-w-[140px] truncate">{session.user?.name}</span>}
        
      
      <button
        type="button"
        className="inline-flex h-11 items-center rounded-bobal border border-white/35 bg-transparent px-3.5 text-white"
        onClick={() => {
          clearSession();
          setSession(null);
          router.refresh();
        }}
      >
        Sign out
      </button>
    </div>
  );
}

