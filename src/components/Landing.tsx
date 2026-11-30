import type { Me } from "@/lib/client";
import { Login } from "./Login";

const FEATURES = [
  {
    icon: "💬",
    title: "Comentarii pe text",
    text: "Selectezi un fragment, lași un comentariu, răspunzi în fir. Ca în Google Docs, dar pe fișiere .md.",
  },
  {
    icon: "🗂️",
    title: "GitHub e sursa adevărului",
    text: "Comentariile stau chiar în fișier. Fiecare salvare e un commit, cu istoric complet.",
  },
  {
    icon: "🤖",
    title: "Gândit pentru agenți AI",
    text: "Claude, Codex și ceilalți agenți citesc comentariile și le răspund direct în repo.",
  },
];

export function Landing({ me, error }: { me: Me; error?: string }) {
  return (
    <main className="landing">
      <section className="hero">
        <h1>RemarkMD</h1>
        <p className="lead">Review, comentarii și colaborare pe documente Markdown, pentru oameni și pentru agenți AI.</p>
      </section>
      <ul className="features">
        {FEATURES.map((f) => (
          <li key={f.title}>
            <span className="icon" aria-hidden>{f.icon}</span>
            <b>{f.title}</b>
            <span className="muted">{f.text}</span>
          </li>
        ))}
      </ul>
      <Login me={me} error={error} />
    </main>
  );
}
