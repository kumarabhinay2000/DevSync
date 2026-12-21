import { Link } from 'react-router'
import { ArrowUpRight, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Code2, FileText, FlaskConical, FolderGit2, GitCompare, Layers3, LockKeyhole, Network, Search, ShieldCheck, Sparkles, Waypoints } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import './landing.css'

const nav = [{ label: 'Product', href: '#product' }, { label: 'Use cases', href: '#use-cases' }, { label: 'FAQ', href: '#faq' }]

function Logo() {
  return <span className="atlas-logo"><svg className="atlas-logo-mark" viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M18 2 32 10v16L18 34 4 26V10L18 2Z" /><path d="m4 10 14 8 14-8M18 18v16" /></svg><span>Baseline</span></span>
}

function AtlasLines() {
  const curves = Array.from({ length: 15 }, (_, i) => `M-50 ${235 + i * 16} C130 ${110 + i * 12}, 260 ${360 - i * 9}, 420 ${210 + i * 5} S690 ${70 + i * 11}, 950 ${170 + i * 14}`)
  return <svg className="atlas-lines" viewBox="0 0 900 420" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="atlas-line"><stop stopColor="#3ccfdb" stopOpacity=".08"/><stop offset=".45" stopColor="#00b8c8" stopOpacity=".6"/><stop offset="1" stopColor="#0d9ea8" stopOpacity=".13"/></linearGradient></defs>
    {curves.map((curve, i) => <g key={i}>
      <path d={curve} fill="none" stroke="url(#atlas-line)" strokeWidth="1" />
      <path className="atlas-line-flow" d={curve} fill="none" stroke="#44cbd1" strokeWidth="2" strokeDasharray="14 120" style={{ animationDelay: `${-i * .31}s` }} />
    </g>)}
    <path d="M40 275 C170 125 240 310 390 210 S650 112 860 174" fill="none" stroke="#18b9bf" strokeWidth="2" />
    <path className="atlas-line-flow atlas-line-main-flow" d="M40 275 C170 125 240 310 390 210 S650 112 860 174" fill="none" stroke="#a7f135" strokeWidth="3" strokeDasharray="18 116" />
    {[40, 190, 390, 620, 860].map((x, i) => <circle className="atlas-line-node" key={x} cx={x} cy={[275, 215, 210, 130, 174][i]} r="5" fill={i === 3 ? '#087f89' : '#0ec9ce'} style={{ animationDelay: `${i * .4}s` }} />)}
  </svg>
}

function Preview() {
  return <figure className="atlas-preview" aria-label="Illustrative question, answer, and source evidence"><div className="atlas-preview-top"><Logo /><span>Illustrative preview</span></div><div className="atlas-preview-question"><Search size={18} /> How does authentication work in this project?</div><div className="atlas-preview-answer"><Sparkles size={19} /><p>The authentication flow validates a signed token before a protected request can access project data.</p></div><div className="atlas-preview-sources"><span className="atlas-preview-label">SOURCE EVIDENCE</span><div><FileText size={15} /> SecurityConfig.java <span>Access rules</span></div><div><FileText size={15} /> AuthService.java <span>Token validation</span></div></div></figure>
}

function Header() {
  return <header className="atlas-header"><div className="atlas-container atlas-header-inner"><a href="#top" aria-label="Baseline home"><Logo /></a><div className="atlas-header-actions"><Link className="atlas-header-login" to="/login">Login</Link><Link className="atlas-header-cta" to="/register">Register</Link><ThemeToggle className="atlas-theme-toggle" /></div></div></header>
}

const journey = [
  { icon: FolderGit2, title: 'Connect', body: 'Create a source project, upload eligible files, and label the revision you want to inspect.' },
  { icon: Network, title: 'Explore', body: 'Explore matches across files, routes, tests, and revisions in the snapshots you uploaded.' },
  { icon: ShieldCheck, title: 'Verify', body: 'Open the source reference behind a result and decide what it actually shows.' },
]

function Journey() {
  return <section id="product" className="atlas-section atlas-journey"><div className="atlas-container atlas-journey-inner"><div className="atlas-section-intro"><span className="atlas-kicker">THE JOURNEY</span><h2>Connect.<br />Explore.<br />Verify.</h2><span className="atlas-accent-line" /></div><ol className="atlas-journey-steps">{journey.map(({ icon: Icon, title, body }, i) => <li key={title}><div className="atlas-journey-icon"><Icon size={52} strokeWidth={1.25} /></div><h3>{title}</h3><p>{body}</p>{i < journey.length - 1 && <span className="atlas-step-connector" aria-hidden>→</span>}</li>)}</ol></div></section>
}

function UseCases() {
  return <section id="use-cases" className="atlas-section atlas-use-cases"><div className="atlas-container atlas-use-grid"><div className="atlas-use-intro"><span className="atlas-kicker">REPOSITORY CONTEXT</span><h2>The right context<br />for every developer.</h2><p>A codebase is easier to navigate when files, changes, and supporting evidence are connected. Baseline brings those clues together for your next investigation.</p></div><article className="atlas-use-item"><div className="atlas-orbit"><Waypoints size={55} strokeWidth={1.25} /></div><h3>For new teammates</h3><p>Start with source snapshots and follow references to the files, routes, and tests that explain a feature.</p></article><article className="atlas-use-item"><div className="atlas-orbit"><Network size={55} strokeWidth={1.25} /></div><h3>For experienced developers</h3><p>Compare revisions, inspect related tests, and review candidate cross-project references before making a change.</p></article></div></section>
}

const impactItems = [
  { icon: FileText, label: 'Changed file', description: 'Start with a file in an uploaded source snapshot.' },
  { icon: FlaskConical, label: 'Related tests', description: 'Find tests that reference the same code.' },
  { icon: Code2, label: 'API routes', description: 'Review route and call candidates linked to it.' },
  { icon: Layers3, label: 'Project references', description: 'See matching references across granted projects.' },
]

function ChangeImpact() {
  return <section className="atlas-impact atlas-section" aria-labelledby="impact-title">
    <div className="atlas-container atlas-impact-inner">
      <div className="atlas-impact-copy"><span className="atlas-kicker">CHANGE CONTEXT</span><h2 id="impact-title">See what a<br />change affects.</h2><p>Follow a change from one file to the parts of the system it may touch. Use the links as investigation leads and confirm the source before acting.</p><span className="atlas-accent-line" /></div>
      <ol className="atlas-impact-path">{impactItems.map(({ icon: Icon, label, description }) => <li key={label}><div className="atlas-impact-icon"><Icon size={40} strokeWidth={1.5} /></div><h3>{label}</h3><p>{description}</p></li>)}</ol>
    </div>
  </section>
}

function Evidence() {
  return <section className="atlas-evidence"><div className="atlas-container atlas-evidence-inner"><div><span className="atlas-kicker">TRACEABLE INSIGHTS</span><h2>Evidence you<br />can follow.</h2><p>Open the file and revision behind an insight. Source references help you check the match and understand its limits before you rely on it.</p></div><div className="atlas-evidence-flow" aria-label="Question connects to source files"><span className="atlas-flow-node"><CircleHelp size={27} /></span><span className="atlas-flow-line" /><span className="atlas-flow-node atlas-flow-center"><Layers3 size={30} /></span><span className="atlas-flow-line" /><div className="atlas-flow-files"><span><FileText size={17} /> Relevant file</span><span><BookOpen size={17} /> Related context</span></div></div></div></section>
}

const signals = [
  { icon: GitCompare, label: 'Revision comparison', description: 'See what changed between two uploaded snapshots.' },
  { icon: Clock3, label: 'Citation freshness', description: 'Check whether a reference still matches the selected revision.' },
  { icon: FlaskConical, label: 'Related tests', description: 'Locate tests that may help verify the behavior.' },
  { icon: Waypoints, label: 'Route candidates', description: 'Follow possible calls between API routes.' },
]

function SourceSignals() {
  return <section className="atlas-signals atlas-section" aria-labelledby="signals-title">
    <div className="atlas-container atlas-signals-inner">
      <div><span className="atlas-kicker">SOURCE SIGNALS</span><h2 id="signals-title">Explore the signals<br />in your source.</h2><p>Move from a general question to specific files, revisions, and tests. Each signal gives you a clear next place to inspect.</p><span className="atlas-accent-line" /></div>
      <ul className="atlas-signals-list">{signals.map(({ icon: Icon, label, description }) => <li key={label}><Icon size={27} strokeWidth={1.5} /><span><strong>{label}</strong><small>{description}</small></span></li>)}</ul>
      <div className="atlas-signals-map" aria-hidden="true"><span className="atlas-signals-core"><Layers3 size={37} strokeWidth={1.5} /></span><i /><i /><i /></div>
    </div>
  </section>
}

function Security() {
  return <section className="atlas-section atlas-security"><div className="atlas-container atlas-security-inner"><div className="atlas-shield" aria-hidden="true"><LockKeyhole size={59} strokeWidth={1.3} /></div><div><span className="atlas-kicker">BUILT FOR YOUR WORKFLOW</span><h2>Respectful, secure access.</h2><p>Workspace membership and explicit project grants control who can read source snapshots and insights. Every source read stays within the project access you have been given.</p><div className="atlas-security-points"><span><Check size={16} /> Project grants</span><span><Check size={16} /> Source scoped access</span></div></div></div></section>
}

const faq = [
  { q: 'What can I explore today?', a: 'You can upload source snapshots and inspect deterministic insights such as related tests, route candidates, and revision comparisons.' },
  { q: 'How are insights connected to source?', a: 'Insights are generated from uploaded snapshot content and include source references where the matching evidence is available.' },
  { q: 'Who can access a project?', a: 'A user needs current workspace membership and an explicit project grant to read its source and insights.' },
]

function Faq() {
  return <section id="faq" className="atlas-section atlas-faq"><div className="atlas-container atlas-faq-inner"><div><span className="atlas-kicker">FAQ</span><h2>Common<br />questions.</h2><span className="atlas-accent-line" /></div><div className="atlas-faq-list">{faq.map(item => <details key={item.q}><summary>{item.q}<ChevronDown size={20} /></summary><p>{item.a}</p></details>)}</div></div></section>
}

function Footer() {
  return <footer className="atlas-footer">
    <div className="atlas-container atlas-footer-main">
      <div className="atlas-footer-brand">
        <a href="#top" aria-label="Baseline home"><Logo /></a>
        <p>Make sense of your source with clear context, traceable insights, and access that respects your team.</p>
      </div>
      <nav aria-label="Explore the page" className="atlas-footer-column">
        <h2>Explore</h2>
        {nav.map(item => <a href={item.href} key={item.href}>{item.label}</a>)}
      </nav>
      <nav aria-label="Account" className="atlas-footer-column">
        <h2>Workspace</h2>
        <Link to="/login">Sign in</Link>
        <Link to="/app/dashboard">Open dashboard</Link>
      </nav>
      <div className="atlas-footer-action">
        <h2>Start exploring</h2>
        <p>See your projects, snapshots, and source insights in one place.</p>
        <Link to="/app/dashboard">Explore Baseline <ArrowUpRight size={17} /></Link>
      </div>
    </div>
    <div className="atlas-footer-bottom"><div className="atlas-container"><span>© 2026 Baseline</span><span>Understand your code. Follow the evidence.</span></div></div>
  </footer>
}

export function LandingPage() {
  return <div className="atlas-page"><a className="atlas-skip" href="#main">Skip to content</a><Header /><main id="main"><section id="top" className="atlas-hero"><AtlasLines /><div className="atlas-container atlas-hero-inner"><div className="atlas-hero-copy"><span className="atlas-kicker">SOURCE-LED DEVELOPMENT</span><h1>Find the answer<br />in your code.</h1><p>Understand your source snapshots through clear, traceable insights. Follow files, revisions, related tests, and route candidates as you investigate a change.</p><Link className="atlas-button" to="/app/dashboard">Explore Baseline <ArrowUpRight size={18} /></Link></div><Preview /><div className="atlas-hero-map" aria-hidden="true"><span>Architecture</span><span>Modules</span><span>APIs</span><span>Dependencies</span><span>Data flow</span><Code2 size={47} strokeWidth={1.4} /></div></div></section><Journey /><UseCases /><ChangeImpact /><Evidence /><SourceSignals /><Security /><Faq /><section className="atlas-final"><AtlasLines /><div className="atlas-container"><h2>Find the answer in your code.</h2><Link className="atlas-button" to="/app/dashboard">Explore Baseline <ArrowUpRight size={18} /></Link></div></section></main><Footer /></div>
}
