"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { api, type Me } from "@/lib/client";

export function TopBar({ me, crumbs }: { me: Me | null; crumbs?: ReactNode }) {
  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    window.location.replace(new URL("/", window.location.href));
  }
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={28} height={28} />
        RemarkMD
      </Link>
      {crumbs && <nav className="crumbs">{crumbs}</nav>}
      <div className="spacer" />
      {me?.user && (
        <div className="user">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {me.user.avatar && <img src={me.user.avatar} alt="" />}
          <span>{me.user.login}</span>
          <button className="btn ghost small" onClick={logout}>Ieșire</button>
        </div>
      )}
    </header>
  );
}
