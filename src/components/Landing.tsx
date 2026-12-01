import type { Me } from "@/lib/client";
import { Login } from "./Login";
import { Icon, type IconName } from "./Icon";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "comment",
    title: "Comentarii pe text",
    text: "Selectezi un fragment, lași un comentariu, răspunzi în fir. Ca în Google Docs, dar pe fișiere .md.",
  },
  {
    icon: "repo",
    title: "GitHub e sursa adevărului",
    text: "Comentariile stau chiar în fișier. Fiecare salvare e un commit, cu istoric complet.",
  },
  {
    icon: "bot",
    title: "Gândit pentru agenți AI",
    text: "Claude, Codex și ceilalți agenți lucrează cu comentariile direct în repo, ca un coleg de review.",
  },
];

const AGENT_ACTIONS: { icon: IconName; title: string; text: string }[] = [
  { icon: "plus", title: "Adaugă comentarii", text: "Fac review la document și lasă comentarii noi pe textul unde văd probleme sau au întrebări." },
  { icon: "reply", title: "Răspund", text: "Răspund în firul de discuție și spun ce au schimbat în document." },
  { icon: "check", title: "Rezolvă", text: "Marchează comentariul ca rezolvat după ce au făcut ce li s-a cerut." },
];

export function Landing({ me, error }: { me: Me; error?: string }) {
  return (
    <main className="landing">
      <section className="hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="" width={120} height={120} />
        <h1>RemarkMD</h1>
        <p className="lead">Review, comentarii și colaborare pe documente Markdown, pentru oameni și pentru agenți AI.</p>
      </section>
      <Login me={me} error={error} />
      <ul className="features">
        {FEATURES.map((f) => (
          <li key={f.title}>
            <span className="icon"><Icon name={f.icon} size={22} /></span>
            <b>{f.title}</b>
            <span className="muted">{f.text}</span>
          </li>
        ))}
      </ul>
      <section className="agents">
        <h2>Ce pot face agenții AI</h2>
        <p className="muted">
          Orice agent care are acces la codul din repo lucrează direct în fișierele <code>.md</code>, după regulile
          pe care RemarkMD le adaugă în repo. Tot ce scrie un agent apare cu eticheta <span className="agent">AI</span>.
        </p>
        <ul>
          {AGENT_ACTIONS.map((a) => (
            <li key={a.title}>
              <span className="icon"><Icon name={a.icon} /></span>
              <span><b>{a.title}</b> <span className="muted">{a.text}</span></span>
            </li>
          ))}
        </ul>
        <p className="muted example">De exemplu: <i>„Fă review la docs/plan.md și lasă comentarii unde vezi probleme.”</i></p>
      </section>
    </main>
  );
}
