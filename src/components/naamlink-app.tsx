"use client";

import {
  AlertTriangle, ArrowRight, BadgeCheck, Ban, BookOpen, Building2, Check, CheckCircle2,
  ChevronRight, CircleUserRound, Clock3, Database, FileCheck2, FileKey2, FileSearch,
  Fingerprint, History, KeyRound, Landmark, Lock, LockKeyhole, Network, RefreshCcw,
  Scale, ScrollText, Send, ShieldAlert, ShieldCheck, TestTube2, Unlock, UserCheck2, X,
  XCircle
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DemoState, Relationship, Role } from "@/domain/types";

type View = "overview" | "documents" | "application" | "credential" | "requests" | "consent" | "security" | "architecture" | "privacy";
type Scenario = "valid" | "replay" | "wrongAudience" | "expired" | "tampered" | "revoked" | "fakeVerifier" | "stolen" | "missingEvidence" | "excessiveRequest";

const nav: Array<{ id: View; label: string; icon: typeof BookOpen }> = [
  { id: "overview", label: "Overview", icon: BookOpen },
  { id: "documents", label: "My documents", icon: FileSearch },
  { id: "application", label: "Application", icon: FileCheck2 },
  { id: "credential", label: "Credential", icon: FileKey2 },
  { id: "requests", label: "Requests", icon: Send },
  { id: "consent", label: "Consent history", icon: History },
  { id: "security", label: "Security Lab", icon: TestTube2 },
  { id: "architecture", label: "Architecture", icon: Network },
  { id: "privacy", label: "Privacy", icon: LockKeyhole }
];

const scenarios: Array<{ id: Scenario; label: string; detail: string; icon: typeof ShieldCheck }> = [
  { id: "valid", label: "Valid transaction proof", detail: "A correctly bound proof", icon: ShieldCheck },
  { id: "replay", label: "Replay attack", detail: "Reuse a consumed nonce", icon: RefreshCcw },
  { id: "wrongAudience", label: "Wrong audience", detail: "Send proof to a bank", icon: Building2 },
  { id: "expired", label: "Expired proof", detail: "Use outside five minutes", icon: Clock3 },
  { id: "tampered", label: "Tampered claim", detail: "Modify after signing", icon: ShieldAlert },
  { id: "revoked", label: "Revoked credential", detail: "Status is not active", icon: Ban },
  { id: "fakeVerifier", label: "Fake verifier", detail: "Unregistered lookalike", icon: AlertTriangle },
  { id: "stolen", label: "Copied transaction proof", detail: "Wrong demo session", icon: Lock },
  { id: "missingEvidence", label: "Approval without evidence", detail: "Officer bypass attempt", icon: FileCheck2 },
  { id: "excessiveRequest", label: "Excessive name history", detail: "Unrelated purpose", icon: History }
];

export function NaamLinkApp() {
  const [state, setState] = useState<DemoState>();
  const [role, setRoleState] = useState<Role>("citizen");
  const [view, setView] = useState<View>("overview");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string>();
  const [fatal, setFatal] = useState<string>();
  const [scenario, setScenario] = useState<Scenario>("valid");
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const response = await fetch("/api/demo", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Could not load the isolated demo state");
    setState(body.state);
  }, []);

  const initializeSession = useCallback(async (nextRole: Role) => {
    const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: nextRole }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Could not initialize a private demo session");
    setRoleState(nextRole);
    await load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      try {
        await initializeSession("citizen");
      } catch (error) {
        setFatal(error instanceof Error ? error.message : "The private demo session could not be initialized safely");
      }
    })();
  }, [initializeSession]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(undefined), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function setRole(next: Role) {
    setBusy(true);
    try {
      const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: next }) });
      if (!response.ok) throw new Error("Could not change role");
      setRoleState(next);
      setToast(`Demo role changed to ${roleLabel(next)}`);
    } catch (error) { setToast(error instanceof Error ? error.message : "Could not change role"); }
    finally { setBusy(false); }
  }

  async function act(input: Record<string, unknown>, success?: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const body = await response.json();
      if (response.status === 401) {
        await initializeSession(role);
        setToast("Your demo session expired and was safely reset. Please retry the action.");
        return false;
      }
      if (!response.ok) throw new Error(body.error ?? "The action could not be completed");
      setState(body.state);
      if (success) setToast(success);
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The action could not be completed");
      return false;
    } finally { setBusy(false); }
  }

  async function reset() {
    if (await act({ action: "reset" }, "Demo reset to synthetic seed data")) {
      setView("overview"); setRoleState("citizen");
      await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "citizen" }) });
    }
  }

  const stage = useMemo(() => getStage(state), [state]);
  if (fatal) return <div className="loading"><div className="panel" style={{ maxWidth: 520, textAlign: "center" }}><ShieldAlert size={34} color="#b42318" style={{ margin: "0 auto 12px" }} /><h2>Demo session unavailable</h2><p className="muted small">{fatal}</p><p className="muted small">No identity operation was attempted. Check the deployment secrets and reload.</p><button className="btn primary" onClick={() => window.location.reload()}>Retry safely</button></div></div>;
  if (!state) return <div className="loading"><div><div className="spinner" /><p>Creating your isolated synthetic demo…</p></div></div>;

  const common = { state, role, busy, setView, setRole, act, reasons, setReasons, scenario, setScenario };
  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView("overview")} aria-label="NaamLink home">
          <span className="brand-mark">N</span><span>NaamLink</span>
        </button>
        <div className="top-actions">
          <span className="demo-chip">Synthetic data · Reference implementation</span>
          <span className={`badge ${role === "officer" ? "amber" : role === "verifier" ? "blue" : "green"}`}><CircleUserRound size={13} />{roleLabel(role)}</span>
        </div>
      </header>
      <div className="app-grid">
        <aside className="sidebar" aria-label="Primary navigation">
          <div className="side-label">Workspace</div>
          <nav className="nav-list">
            {nav.map((item) => <button key={item.id} className={`nav-item ${item.id === "security" ? "security-link" : ""} ${view === item.id ? "active" : ""}`} onClick={() => setView(item.id)} aria-label={item.label} aria-current={view === item.id ? "page" : undefined}><item.icon size={17} /><span>{item.label}</span>{item.id === "security" && <em>Core</em>}</button>)}
          </nav>
          <div className="role-card">
            <label htmlFor="role">Demo role switcher</label>
            <select id="role" value={role} disabled={busy} onChange={(event) => void setRole(event.target.value as Role)}>
              <option value="citizen">Demo citizen</option><option value="officer">Demo officer</option><option value="verifier">Demo university verifier</option>
            </select>
          </div>
          <button className="reset" onClick={() => void reset()} disabled={busy}><RefreshCcw size={13} /> <span>Reset demo</span></button>
        </aside>
        <main className="main"><div className="content">
          {view !== "overview" && <DemoProgress stage={stage} />}
          {view === "overview" && <Overview {...common} />}
          {view === "documents" && <Documents {...common} />}
          {view === "application" && <Application {...common} />}
          {view === "credential" && <Credential {...common} />}
          {view === "requests" && <Requests {...common} />}
          {view === "consent" && <Consent {...common} />}
          {view === "security" && <SecurityLab {...common} />}
          {view === "architecture" && <Architecture />}
          {view === "privacy" && <Privacy />}
        </div></main>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

type AppProps = {
  state: DemoState; role: Role; busy: boolean; setView: (view: View) => void; setRole: (role: Role) => Promise<void>;
  act: (input: Record<string, unknown>, success?: string) => Promise<boolean>; reasons: Record<string, string>;
  setReasons: React.Dispatch<React.SetStateAction<Record<string, string>>>; scenario: Scenario; setScenario: (value: Scenario) => void;
};

function DemoProgress({ stage }: { stage: number }) {
  const labels = ["Discover", "Apply", "Review", "Issue", "Consent", "Verify"];
  return <div className="progress" aria-label={`Demo progress: stage ${stage} of 6`}>{labels.map((label, index) => <div key={label} className={`progress-step ${index + 1 < stage ? "done" : index + 1 === stage ? "current" : ""}`}><span className="step-dot">{index + 1 < stage ? <Check size={12} /> : index + 1}</span>{label}</div>)}</div>;
}

function PageHead({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1><p>{subtitle}</p></div>{children}</div>;
}

function Overview({ setView }: AppProps) {
  return <>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow">Consent-based identity proof</div><h1>NaamLink<span>Different names. One verified identity.</span></h1><p>Your documents may spell or arrange your name differently. NaamLink helps establish the relationship once and provide only the proof an organization needs—with your consent.</p><div className="button-row"><button className="btn primary" onClick={() => setView("documents")}>Start guided demo <ArrowRight size={16} /></button><button className="btn secondary" onClick={() => setView("architecture")}>See how verification works</button></div></div>
      <div className="hero-visual" aria-hidden="true"><div className="identity-stack"><div className="name-slip">PRASANNA KARTHIK V</div><div className="name-slip">V PRASANNA KARTHIK</div><div className="name-slip">Prasanna Karthik Vivekanandan</div><div className="seal"><BadgeCheck size={30} /></div></div></div>
    </section>
    <div className="disclaimer"><AlertTriangle size={18} /> <div><strong>Hackathon reference implementation.</strong> Synthetic data only. NaamLink is not affiliated with or approved by UIDAI, DigiLocker, Passport Seva, the Income Tax Department, or any government authority.</div></div>
    <section className="security-spotlight">
      <div><div className="eyebrow">The infrastructure test</div><h2>Don’t just trust the proof. Try to break it.</h2><p>NaamLink’s Security Lab makes the hard parts visible: ambiguous initials fail into human review, disclosures stay narrow, replayed proofs are consumed, and revoked credentials stop working immediately.</p><button className="btn primary" onClick={() => setView("security")}><TestTube2 size={16} /> Open Security Lab</button></div>
      <div className="security-proof-grid"><div><RefreshCcw size={18} /><strong>Replay</strong><span>One-time nonce</span></div><div><Fingerprint size={18} /><strong>Minimum data</strong><span>One relationship</span></div><div><Ban size={18} /><strong>Revocation</strong><span>Live status check</span></div><div><AlertTriangle size={18} /><strong>Ambiguity</strong><span>Evidence policy</span></div></div>
    </section>
    <section className="principles">
      <div className="principle"><CircleUserRound size={24} color="#0b756c" /><h3>Citizen-approved in demo</h3><p>The demo citizen session sees the verifier profile, purpose, exact claim, and retention before every proof.</p></div>
      <div className="principle"><BadgeCheck size={24} color="#0b756c" /><h3>Machine-verifiable</h3><p>Signed, short-lived proofs are checked automatically against issuer trust and status.</p></div>
      <div className="principle"><Fingerprint size={24} color="#0b756c" /><h3>Privacy-preserving</h3><p>One relationship is disclosed for one transaction; unrelated aliases stay hidden.</p></div>
    </section>
    <section className="before-after"><div><h3>Before</h3><p>Citizens repeatedly submit affidavits, photocopies, and explanations—sharing far more personal information than needed.</p></div><div className="arrow-box"><ArrowRight /></div><div><h3>After</h3><p>An authorized issuer validates the relationship once. Citizens provide fresh, limited proofs whenever required.</p></div></section>
  </>;
}

function Documents({ state, setView }: AppProps) {
  return <><PageHead title="Your connected documents" subtitle="Synthetic records from simulated authorities. Each is labelled as a simulated source attestation and carries a deterministic evidence hash; no source signature is verified." />
    <div className="grid three">{state.documents.map((doc) => <article className="panel doc-card" key={doc.id}><div className="panel-head"><span className="doc-type">{doc.type}</span><span className="badge blue"><BadgeCheck size={12} /> Simulated source attestation</span></div><div className="doc-name">{doc.name}</div><span className="doc-ref">{doc.reference}</span><div className="meta-list"><div className="meta-row"><span>Synthetic authority</span><strong>{doc.authority}</strong></div><div className="meta-row"><span>Retrieved</span><strong><time dateTime={doc.retrieved}>{formatDate(doc.retrieved)}</time></strong></div><div className="meta-row"><span>Evidence hash</span><strong>{shortHash(doc.evidenceHash)}</strong></div></div></article>)}</div>
    <section className="panel" style={{ marginTop: 18 }}><div className="panel-head"><div><h2>Proposed canonical name</h2><p className="muted small">A recommendation for human review—not an automatic authority.</p></div><span className="badge amber"><UserCheck2 size={12} /> Review required</span></div><h3 style={{ fontSize: 25, marginBottom: 9 }}>{state.person.canonicalName}</h3><ul className="analysis-list"><li>The passport contains the expanded representation.</li><li>Other sources may contain supported abbreviations or different token order.</li><li>P KARTHIK contains an ambiguous initial and can never be approved solely by similarity.</li><li>The citizen and an authorized officer must review every submitted relationship.</li></ul><div className="button-row" style={{ marginTop: 18 }}><button className="btn primary" onClick={() => setView("application")}>Review discrepancies <ArrowRight size={15} /></button></div></section>
  </>;
}

function Application({ state, role, busy, setView, setRole, act, reasons, setReasons }: AppProps) {
  const submitted = state.application.status !== "draft";
  const selected = state.relationships.filter((rel) => rel.selected);
  const allReviewed = selected.length > 0 && selected.every((rel) => rel.reviewStatus !== "pending");
  const [optimisticDeclaration, setOptimisticDeclaration] = useState<boolean>();
  const declarationAccepted = optimisticDeclaration ?? state.application.declarationAccepted;
  async function updateDeclaration(accepted: boolean) {
    setOptimisticDeclaration(accepted);
    await act({ action: "setDeclaration", accepted });
    setOptimisticDeclaration(undefined);
  }
  return <><PageHead title={role === "officer" ? "Officer review" : "Name equivalence application"} subtitle={role === "officer" ? "Review each relationship independently. There is deliberately no approve-all action." : "Choose the exact document-name relationships you want the issuer to consider."}>{role !== "officer" && submitted && <button className="btn secondary" onClick={() => void setRole("officer")}>Switch to officer review</button>}</PageHead>
    {role === "officer" && state.application.status === "draft" && <div className="panel"><Empty icon={FileCheck2} title="No submitted application" text="Switch to the citizen role, accept the declaration, and submit selected relationships first." action="Switch to citizen" onClick={() => void setRole("citizen")} /></div>}
    {(role !== "officer" || submitted) && <div className="panel flush">
      {state.relationships.map((rel) => role === "officer" ? <OfficerRelationship key={rel.id} rel={rel} state={state} busy={busy} reason={reasons[rel.id] ?? defaultReason(rel)} setReason={(value) => setReasons((current) => ({ ...current, [rel.id]: value }))} decide={(decision) => act({ action: "reviewRelationship", relationshipId: rel.id, decision, reason: reasons[rel.id] ?? defaultReason(rel) }, `${rel.sourceName}: ${decision}`)} /> : <CitizenRelationship key={rel.id} rel={rel} disabled={submitted || busy} toggle={(checked) => act({ action: "toggleRelationship", relationshipId: rel.id, selected: checked })} />)}
    </div>}
    {role === "citizen" && !submitted && <section className="panel" style={{ marginTop: 18 }}><h3>Required declaration</h3><label className="declaration"><input type="checkbox" checked={declarationAccepted} onChange={(e) => void updateDeclaration(e.target.checked)} /><span>I declare the information is accurate. I understand that NaamLink establishes document-name equivalence; it does not change source documents or authorize financial, property, payment, or legal-name transactions.</span></label><div className="button-row" style={{ marginTop: 16 }}><button className="btn primary" disabled={busy || !declarationAccepted || selected.length === 0} onClick={() => void act({ action: "submitApplication" }, "Application submitted for individual officer review")}>Submit {selected.length} relationship{selected.length === 1 ? "" : "s"}</button></div></section>}
    {role === "citizen" && submitted && <div className="panel" style={{ marginTop: 18 }}><Empty icon={Clock3} title={allReviewed ? "Review complete" : "Application awaiting officer review"} text={allReviewed ? "The issuer can now issue a credential containing approved relationships only." : "Each relationship must receive its own decision and reason."} action="Continue as officer" onClick={() => void setRole("officer")} /></div>}
    {role === "officer" && allReviewed && <div className="panel" style={{ marginTop: 18 }}><div className="button-row"><button className="btn success" disabled={busy || state.application.status === "issued"} onClick={async () => { if (await act({ action: "issueCredential" }, "Signed credential issued")) setView("credential"); }}><KeyRound size={15} /> Issue signed credential</button><span className="muted small">Only individually approved relationships will be included.</span></div></div>}
  </>;
}

function CitizenRelationship({ rel, disabled, toggle }: { rel: Relationship; disabled: boolean; toggle: (checked: boolean) => Promise<boolean> }) {
  return <div className="relationship"><input aria-label={`Include ${rel.sourceName}`} type="checkbox" checked={rel.selected} disabled={disabled} onChange={(event) => void toggle(event.target.checked)} /><div><div className="name-value">{rel.sourceName}</div><div className="relationship-detail">Source representation</div></div><ChevronRight size={18} color="#9aa2b3" /><div><div className="name-value">{rel.canonicalName}</div><ul className="analysis-list">{rel.analysis.observations.slice(0, 2).map((item) => <li key={item}>{item}</li>)}</ul></div><AnalysisBadge rel={rel} /></div>;
}

function OfficerRelationship({ rel, state, busy, reason, setReason, decide }: { rel: Relationship; state: DemoState; busy: boolean; reason: string; setReason: (value: string) => void; decide: (decision: "approved" | "rejected") => Promise<boolean> }) {
  const doc = state.documents.find((item) => item.id === rel.documentId)!;
  const registryEvidence = rel.documentId === "degree" ? state.supportingEvidence.find((item) => item.documentReference === doc.reference && item.recordedName === rel.sourceName && item.subjectId === state.person.subjectId && item.studentReference === doc.subjectReference) : undefined;
  if (!rel.selected) return null;
  return <div className="relationship" style={{ alignItems: "start" }}><span><FileSearch size={18} color="#5260c5" /></span><div><div className="name-value">{rel.sourceName}</div><div className="relationship-detail">{doc.type} · {doc.reference}</div><div className="relationship-detail">{shortHash(doc.evidenceHash)}</div></div><ChevronRight size={18} color="#9aa2b3" /><div><div className="name-value">{rel.canonicalName}</div><ul className="analysis-list">{rel.analysis.observations.map((item) => <li key={item}>{item}</li>)}</ul>{rel.analysis.missingEvidence.length > 0 && <p className="small" style={{ color: "#a65309" }}><strong>Similarity cannot resolve:</strong> {rel.analysis.missingEvidence.join("; ")}</p>}{rel.documentId === "degree" && <div className={`evidence-chain ${registryEvidence ? "satisfied" : "missing"}`}><strong>{registryEvidence ? "Required evidence chain satisfied" : "Required evidence chain missing"}</strong>{registryEvidence ? <><span>{registryEvidence.type} · {registryEvidence.authority}</span><span>Degree {registryEvidence.documentReference} → student {registryEvidence.studentReference} → applicant {registryEvidence.subjectId}</span><span>Registry name {registryEvidence.recordedName} · {shortHash(registryEvidence.evidenceHash)}</span><em>This simulated source-attested registry chain—not name similarity—is the approval prerequisite.</em></> : <em>Approval is blocked server-side until the matching synthetic registry record is present.</em>}</div>}</div><div style={{ minWidth: 215 }}><AnalysisBadge rel={rel} />{rel.reviewStatus === "pending" ? <><textarea className="reason" aria-label={`Officer reason for ${rel.sourceName}`} value={reason} onChange={(event) => setReason(event.target.value)} /><div className="button-row"><button className="btn success" disabled={busy || reason.length < 8 || (rel.documentId === "degree" && !registryEvidence)} onClick={() => void decide("approved")}><Check size={14} /> Approve</button><button className="btn danger" disabled={busy || reason.length < 8} onClick={() => void decide("rejected")}><X size={14} /> Reject</button></div></> : <p className="small"><strong>{rel.reviewStatus === "approved" ? "Approved" : "Rejected"}:</strong> {rel.officerReason}</p>}</div></div>;
}

function AnalysisBadge({ rel }: { rel: Relationship }) {
  if (rel.reviewStatus === "approved") return <span className="badge green"><CheckCircle2 size={12} /> Approved</span>;
  if (rel.reviewStatus === "rejected") return <span className="badge red"><XCircle size={12} /> Rejected</span>;
  return <span className={`badge ${rel.analysis.relationship === "exact_match" ? "green" : "amber"}`}><AlertTriangle size={12} /> {rel.analysis.relationship === "exact_match" ? "Exact Match" : `Manual Review · ${humanize(rel.analysis.relationship)}`}</span>;
}

function Credential({ state, role, busy, setView, setRole, act }: AppProps) {
  const credential = state.credential;
  if (!credential) return <><PageHead title="Name Equivalence Credential" subtitle="A signed credential appears here after individual officer decisions." /><div className="panel"><Empty icon={FileKey2} title="No credential issued yet" text="Complete the application and officer review before issuing a credential." action="Go to application" onClick={() => setView("application")} /></div></>;
  return <><PageHead title="Name Equivalence Credential" subtitle="A server-signed prototype credential held for this synthetic citizen."><StatusBadge status={credential.status} /></PageHead>
    <section className="panel credential"><div className="panel-head"><div><span className="doc-type">NaamLink credential · v0.1 prototype</span><h2 style={{ margin: "10px 0 4px", fontSize: 26 }}>{credential.canonicalName}</h2><div className="credential-id">{credential.id}</div></div><div className="seal" style={{ position: "static", borderColor: "white", width: 62, height: 62 }}><BadgeCheck size={27} /></div></div>
      <div className="grid two" style={{ position: "relative", zIndex: 1 }}><div><div className="meta-row"><span>Opaque subject</span><strong>{credential.subjectId}</strong></div><div className="meta-row"><span>Issuer</span><strong>{credential.issuer}</strong></div><div className="meta-row"><span>Issued</span><strong>{formatDate(credential.issuedAt)}</strong></div><div className="meta-row"><span>Expires</span><strong>{formatDate(credential.expiresAt)}</strong></div></div><div><div className="meta-row"><span>Algorithm</span><strong>{credential.signature.algorithm}</strong></div><div className="meta-row"><span>Key ID</span><strong>{credential.signature.keyId}</strong></div><div className="meta-row"><span>Schema</span><strong>{credential.schema}</strong></div><div className="meta-row"><span>Signed token</span><strong>{credential.signature.tokenPreview}</strong></div></div></div>
      <h3 style={{ marginTop: 25 }}>Individually approved relationships</h3>{credential.relationships.map((rel) => <div className="claim" key={`${rel.documentReference}-${rel.sourceName}`}><CheckCircle2 size={18} color="#0b756c" /><div><strong>{rel.sourceName}</strong> belongs to this credential holder<div className="muted small">{rel.documentReference} · {humanize(rel.relationship)}</div></div></div>)}
      <p className="small muted">Evidence is referenced by hashes. No complete Aadhaar number is stored or disclosed. Rejected relationships are absent.</p>
    </section>
    <div className="grid two" style={{ marginTop: 18 }}><section className="panel"><h3>Credential status</h3><p className="small muted">Status changes take effect on subsequent verification. This demo registry stores status—not a searchable alias directory.</p>{role === "officer" ? <div className="button-row"><button className="btn secondary" disabled={busy || credential.status === "suspended"} onClick={() => void act({ action: "setCredentialStatus", status: "suspended", reason: "Manual suspension requested for demo review." }, "Credential suspended")}>Suspend</button><button className="btn danger" disabled={busy || credential.status === "revoked"} onClick={() => void act({ action: "setCredentialStatus", status: "revoked", reason: "Credential revoked by authorized demo officer." }, "Credential revoked")}>Revoke</button><button className="btn ghost" disabled={busy || credential.status === "active" || state.person.disputeRaised} onClick={() => void act({ action: "setCredentialStatus", status: "active", reason: "Officer restored active status after demo review." }, "Credential restored")}>Restore active</button>{state.person.disputeRaised && <span className="small muted">Open dispute blocks reactivation.</span>}</div> : <button className="btn secondary" onClick={() => void setRole("officer")}>Switch to officer controls</button>}</section><section className="panel"><h3>Next: request a limited proof</h3><p className="small muted">The university asks for one approved degree-name relationship, not the citizen’s complete name history.</p><button className="btn primary" onClick={() => setView("requests")}>Go to proof requests <ArrowRight size={14} /></button></section></div>
  </>;
}

function Requests({ state, role, busy, setRole, act }: AppProps) {
  const request = state.request;
  return <><PageHead title="Proof request" subtitle="One verifier, one relationship, one purpose, and a short-lived transaction.">{!request && <button className="btn primary" disabled={busy || !state.credential} onClick={async () => { if (role !== "verifier") await setRole("verifier"); await act({ action: "createRequest", trusted: true }, "University proof request created"); }}><Send size={14} /> Create university request</button>}</PageHead>
    {!request && <div className="panel"><Empty icon={Send} title="No active proof request" text="The fictional university scholarship portal can request the exact P KARTHIK degree relationship." action={role === "verifier" ? "Create request" : "Switch and create request"} onClick={async () => { if (role !== "verifier") await setRole("verifier"); await act({ action: "createRequest", trusted: true }, "University proof request created"); }} /></div>}
    {request && <>
      <section className="panel request-banner"><div className="panel-head"><div><span className="doc-type">{request.trusted ? "Simulated trusted verifier profile" : "Unverified requester"}</span><h2 style={{ margin: "7px 0" }}>{request.organization}</h2><div className="small muted">{request.domain}</div></div><span className={`badge ${request.trusted ? "green" : "red"}`}>{request.trusted ? <BadgeCheck size={12} /> : <ShieldAlert size={12} />}{request.trusted ? "Demo policy match" : "Approval blocked"}</span></div>
        <div className="grid two"><div><div className="meta-row"><span>Purpose</span><strong>{request.purpose}</strong></div><div className="meta-row"><span>Exact relationship</span><strong>{request.requestedRelationship}</strong></div><div className="meta-row"><span>Document</span><strong>{request.documentReference}</strong></div></div><div><div className="meta-row"><span>Retention</span><strong>{request.retention}</strong></div><div className="meta-row"><span>Request expires</span><strong>{formatDate(request.expiresAt)}</strong></div><div className="meta-row"><span>Risk</span><strong>{request.trusted ? "Standard educational verification" : "High risk — unregistered domain"}</strong></div></div></div>
        <div className="disclosure"><div className="disclose-yes"><strong>Data disclosed</strong><br />Claim result, degree reference, P KARTHIK, current name, issuer, transaction bindings, and validity window.</div><div className="disclose-no"><strong>Data not disclosed</strong><br />Aadhaar reference, PAN, passport, employer name, unrelated variants, address, date of birth, or evidence documents.</div></div>
        {request.status === "pending" && (role === "citizen" ? <div className="button-row"><button className="btn success" disabled={busy || !request.trusted} onClick={() => void act({ action: "decideConsent", decision: "approved" }, "Scoped consent recorded and proof created")}><Check size={15} /> Approve this request</button><button className="btn danger" disabled={busy} onClick={() => void act({ action: "decideConsent", decision: "denied" }, "Request denied; no proof was created")}><X size={15} /> Deny</button></div> : <button className="btn primary" onClick={() => void setRole("citizen")}>Switch to citizen for consent</button>)}
        {request.status !== "pending" && <span className={`badge ${request.status === "approved" ? "green" : "red"}`}>{request.status === "approved" ? <Check size={12} /> : <X size={12} />}{request.status === "approved" ? "Citizen approved" : "Citizen denied"}</span>}
      </section>
      {state.presentation && <section className="panel" style={{ marginTop: 18 }}><div className="panel-head"><div><h2>Minimum-disclosure transaction proof</h2><p className="small muted">Issuer service–signed JWT · bound to this demo session · {state.presentation.tokenPreview}</p></div><span className="badge blue"><Clock3 size={12} /> Five-minute proof</span></div><div className="disclaimer" style={{ marginTop: 0 }}><AlertTriangle size={16} /><div>This is a newly issued minimum-data transaction JWT. It is not SD-JWT selective disclosure and is not signed by a citizen-held hardware key.</div></div><pre style={{ whiteSpace: "pre-wrap", fontSize: 11, lineHeight: 1.6, background: "#0e1935", color: "#dbe3ff", padding: 17, borderRadius: 10, overflow: "auto" }}>{JSON.stringify({ claim: "degree_name_belongs_to_applicant", result: true, document_reference: request.documentReference, submitted_name: "P KARTHIK", current_name: state.person.canonicalName, issuer: "NaamLink Demo Revenue Authority", audience: request.domain, purpose: "scholarship_application", nonce: `${request.nonce.slice(0, 8)}…`, issued_at: state.presentation.issuedAt, expires_at: state.presentation.expiresAt }, null, 2)}</pre>{role === "verifier" ? <button className="btn primary" disabled={busy} onClick={() => void act({ action: "verifyPresentation" }, "Transaction proof verification complete")}><ShieldCheck size={15} /> Verify transaction proof</button> : <button className="btn primary" onClick={() => void setRole("verifier")}>Switch to university verifier</button>}</section>}
      {state.verification && <VerificationResultView result={state.verification} />}
    </>}
  </>;
}

function VerificationResultView({ result }: { result: NonNullable<DemoState["verification"]> }) {
  return <section className="panel" style={{ marginTop: 18 }}><div className={`result-box ${result.accepted ? "accepted" : "rejected"}`}>{result.accepted ? <BadgeCheck size={27} /> : <XCircle size={27} />}<div><h2>{result.title}</h2><p>{result.explanation}</p></div></div><div className="checklist">{result.checks.map((check) => <div className={`check ${check.passed ? "pass" : "fail"}`} key={check.label}>{check.passed ? <CheckCircle2 size={18} color="#0b756c" /> : <XCircle size={18} color="#b42318" />}<div><strong>{check.label}</strong><span>{check.detail}</span></div></div>)}</div><div className="disclaimer" style={{ borderColor: "#d5d9e3", background: "#f7f8fb", color: "#536078" }}><Scale size={18} /><div>This proves name equivalence only. It does not authorize a payment, account change, property transfer, or legal name change.</div></div></section>;
}

function Consent({ state, role, busy, setRole, act }: AppProps) {
  return <><PageHead title="Consent & audit history" subtitle="See what was requested, what was shared, and the security-relevant actions recorded for this demo identity." />
    <div className="grid two"><section className="panel"><div className="panel-head"><h2>Consent receipts</h2><span className="badge blue">{state.consents.length} record{state.consents.length === 1 ? "" : "s"}</span></div>{state.consents.length === 0 ? <Empty icon={ScrollText} title="No consent history" text="Approved, denied, and withdrawn decisions will appear here." /> : state.consents.map((consent) => <div className="claim" key={consent.id}><div style={{ flex: 1 }}><div className="panel-head" style={{ margin: 0 }}><strong>{consent.organization}</strong><span className={`badge ${consent.decision === "approved" ? "green" : consent.decision === "withdrawn" ? "amber" : "red"}`}>{consent.decision}</span></div><p className="small muted">{formatDate(consent.time)} · {consent.fields.length ? consent.fields.join(", ") : "No data disclosed"}</p>{consent.decision === "approved" && (role === "citizen" ? <button className="btn ghost" disabled={busy} onClick={() => void act({ action: "withdrawConsent", consentId: consent.id }, "Future consent withdrawn")}>Withdraw future consent</button> : <button className="btn ghost" onClick={() => void setRole("citizen")}>Switch to citizen to manage</button>)}</div></div>)}</section>
      <section className="panel"><h2>Wallet & recourse</h2><p className="small muted">Locking blocks new citizen approvals. A dispute suspends the credential pending human investigation.</p><div className="button-row">{role === "citizen" ? <><button className="btn secondary" disabled={busy} onClick={() => void act({ action: "toggleWallet" }, state.person.walletLocked ? "Wallet unlocked" : "Wallet locked")}>{state.person.walletLocked ? <Unlock size={14} /> : <Lock size={14} />}{state.person.walletLocked ? "Unlock wallet" : "Lock wallet"}</button><button className="btn danger" disabled={busy || state.person.disputeRaised} onClick={() => void act({ action: "raiseDispute" }, "Dispute raised; credential suspended")}>Raise a dispute</button></> : <button className="btn secondary" onClick={() => void setRole("citizen")}>Switch to citizen controls</button>}</div><div className="meta-list"><div className="meta-row"><span>Wallet</span><strong>{state.person.walletLocked ? "Locked" : "Available"}</strong></div><div className="meta-row"><span>Dispute</span><strong>{state.person.disputeRaised ? "Open — manual review" : "None"}</strong></div><div className="meta-row"><span>Credential</span><strong>{state.credential?.status ?? "Not issued"}</strong></div></div></section></div>
    <section className="panel" style={{ marginTop: 18 }}><div className="panel-head"><div><h2>Tamper-evident audit trail</h2><p className="small muted">Each event hashes the prior event. This detects modification; it is not an immutable external ledger.</p></div><span className="badge green"><ShieldCheck size={12} /> Chain linked</span></div><div className="timeline">{[...state.audit].reverse().map((event) => <div className="event" key={event.id}><span className="event-dot" /><div><h4>{humanize(event.action)} <span className={`badge ${event.result === "success" ? "green" : event.result === "warning" ? "amber" : "red"}`}>{event.result}</span></h4><p>{event.detail} · {formatDate(event.time)}</p><code>{event.eventHash.slice(0, 22)}… ← {event.previousEventHash.slice(0, 12)}</code></div></div>)}</div></section>
  </>;
}

function SecurityLab({ state, role, busy, setRole, act, scenario, setScenario }: AppProps) {
  const ready = Boolean(state.credential && state.request && state.presentation);
  const setupIndependent = scenario === "fakeVerifier" || scenario === "missingEvidence" || scenario === "excessiveRequest";
  const selected = scenarios.find((item) => item.id === scenario)!;
  return <><PageHead title="Security Lab" subtitle="Try common attacks against the same verification policy used in the golden journey."><span className="badge amber"><TestTube2 size={12} /> Interactive simulation</span></PageHead>
    {!ready && <div className="disclaimer"><AlertTriangle size={18} /><div><strong>Setup needed for token tests.</strong> Issue a credential, create the university request, and approve consent before replay, binding, expiry, tamper, or status scenarios. Evidence-policy, excessive-request, and fake-verifier probes run independently after issuance.</div></div>}
    <div className="scenario-grid">{scenarios.map((item) => <button key={item.id} className={`scenario ${scenario === item.id ? "active" : ""}`} onClick={() => setScenario(item.id)}><item.icon size={18} /><strong>{item.label}</strong><span>{item.detail}</span></button>)}</div>
    <section className="panel"><div className="panel-head"><div><span className="doc-type">Attack attempted</span><h2 style={{ margin: "7px 0" }}>{selected.label}</h2><p className="small muted">{scenarioDescription(scenario)}</p></div><selected.icon size={28} color={scenario === "valid" ? "#0b756c" : "#a65309"} /></div>
      <div className="button-row"><button className="btn primary" disabled={busy || (!ready && !setupIndependent) || !state.credential} onClick={async () => { if (role !== "verifier") await setRole("verifier"); await act({ action: "runSecurityScenario", scenario }, `${selected.label} simulation complete`); }}><TestTube2 size={15} /> Run scenario</button>{!state.credential && <span className="small muted">Issue a credential first.</span>}</div>
    </section>
    {state.verification ? <VerificationResultView result={state.verification} /> : <section className="panel" style={{ marginTop: 18 }}><Empty icon={ShieldCheck} title="Run a scenario" text="The lab will show every performed check, the decision, a human explanation, and a linked audit event." /></section>}
    <div className="grid three" style={{ marginTop: 18 }}><div className="panel"><h3>Bound to context</h3><p className="small muted">Audience, nonce, transaction, purpose, isolated demo session, and expiry are signed by the issuer service.</p></div><div className="panel"><h3>One-time use</h3><p className="small muted">A nonce is marked consumed only after successful verification. A second use fails closed.</p></div><div className="panel"><h3>Status-aware</h3><p className="small muted">Suspension or revocation invalidates later proofs even when their signatures remain mathematically valid.</p></div></div>
  </>;
}

function Architecture() {
  const nodes = [
    { icon: Landmark, label: "Simulated sources", sub: "Attestations + hashes" },
    { icon: UserCheck2, label: "Demo issuer role", sub: "Reviews & signs" },
    { icon: CircleUserRound, label: "Demo citizen session", sub: "Approves disclosure", highlight: true },
    { icon: Building2, label: "Simulated verifier profile", sub: "Requests one claim" },
    { icon: KeyRound, label: "Trust & status registry", sub: "Keys + status only" }
  ];
  return <><PageHead title="Trust architecture" subtitle="A minimal, standards-inspired path from simulated source-attested evidence to a transaction-bound proof." />
    <section className="panel"><span className="doc-type">Credential and proof flows</span><div className="architecture-flow">{nodes.map((node) => <div className={`arch-node ${node.highlight ? "highlight" : ""}`} key={node.label}><div><node.icon size={25} style={{ margin: "0 auto 9px" }} /><div>{node.label}</div><div style={{ fontWeight: 500, fontSize: 10, opacity: .72, marginTop: 4 }}>{node.sub}</div></div></div>)}</div><p className="small muted">The issuer service signs the credential and each approved minimum-disclosure transaction proof. The citizen controls consent in an isolated demo session; session binding is not hardware holder proof-of-possession. The verifier validates the issuer-service signatures and current status.</p></section>
    <div className="grid two" style={{ marginTop: 18 }}><section className="panel"><h2>Trust boundaries</h2><div className="claim"><Database size={18} color="#4f5fce" /><div><strong>Source → issuer</strong><div className="small muted">Simulated source-attested records and deterministic evidence hashes cross this boundary.</div></div></div><div className="claim"><FileKey2 size={18} color="#4f5fce" /><div><strong>Issuer → citizen session</strong><div className="small muted">A signed credential includes only individually approved relationships.</div></div></div><div className="claim"><ShieldCheck size={18} color="#4f5fce" /><div><strong>Citizen session → verifier</strong><div className="small muted">After consent, the issuer service creates a new minimum-disclosure transaction proof for one requested relationship.</div></div></div></section><section className="panel"><h2>Deliberately not centralized</h2><ul className="analysis-list"><li>No verifier can search people by name.</li><li>The registry has issuer keys and status—not citizen aliases.</li><li>Transaction proof tokens and private signing keys never enter application logs.</li><li>Unrelated historical names are not sent to the university.</li><li>Opaque holder identifiers avoid a public identity index.</li></ul><div className="trust-note small muted">Each visitor gets isolated process-local demo state. A single long-lived public instance is supported; multi-instance continuity requires a shared state store.</div></section></div>
    <section className="panel" style={{ marginTop: 18 }}><h2>Prototype substitutions</h2><div className="grid three"><RoadmapItem title="Proof format" now="New minimum-disclosure EdDSA JWT" later="W3C VC + SD-JWT VC selective disclosure" /><RoadmapItem title="Exchange protocol" now="First-party JSON API" later="OpenID4VCI and OpenID4VP" /><RoadmapItem title="Holder binding" now="HMAC-derived demo session binding" later="Passkey / hardware-backed proof-of-possession" /><RoadmapItem title="Issuer key" now="Deployment-secret Ed25519 key" later="HSM, rotation, and compromise recovery" /><RoadmapItem title="Source integration" now="Simulated source-attested records" later="Cryptographically verified DigiLocker / API Setu sources" /><RoadmapItem title="Persistence" now="Per-visitor process-local state" later="Encrypted shared state for multiple instances" /></div></section>
  </>;
}

function Privacy() {
  return <><PageHead title="Privacy by design" subtitle="Name history can expose sensitive personal context. NaamLink treats every additional alias as data that needs a reason to be shared." />
    <div className="grid three"><PrivacyItem icon={CircleUserRound} title="Citizen in the loop" text="The citizen sees who is asking, why, which relationship, how long it will be retained, and what stays hidden." /><PrivacyItem icon={Fingerprint} title="Pairwise transactions" text="Fresh nonces and transaction binding reduce cross-verifier correlation; the proof is not a reusable identity card." /><PrivacyItem icon={FileSearch} title="No name search" text="Verifiers cannot query a centralized alias database. They can only validate a proof presented by the authenticated holder." /><PrivacyItem icon={Database} title="Minimum storage" text="Evidence is referenced by hashes where practical. Complete Aadhaar numbers are never placed in credentials or proofs." /><PrivacyItem icon={History} title="Visible receipts" text="Approved, denied, and withdrawn decisions are recorded. Withdrawal stops future consent-based sharing, subject to legal obligations." /><PrivacyItem icon={Scale} title="Human recourse" text="Ambiguity goes to manual review. Citizens can dispute and suspend an incorrect credential and use an alternative review route." /></div>
    <section className="panel" style={{ marginTop: 18 }}><h2>What a university learns</h2><div className="disclosure"><div className="disclose-yes"><strong>Necessary for this scholarship transaction</strong><br />That P KARTHIK on DEMO-UNIV-2019-4821 belongs to the credential subject in the current isolated demo session; issuer, purpose, audience, nonce, and validity.</div><div className="disclose-no"><strong>Kept private</strong><br />Aadhaar and PAN references, passport record, employer representation, complete evidence trail, address, birthday, and other identity attributes.</div></div><p className="small muted">This prototype models consent-based sharing. Consent does not erase other legal bases, statutory duties, retention rules, or a person’s rights under applicable law. Production deployment requires a privacy-impact assessment and independent governance.</p></section>
    <div className="disclaimer"><ShieldAlert size={18} /><div><strong>Sensitive context warning.</strong> Historical or changed names may reveal marriage, religion, gender transition, caste, region, or other private circumstances. They must never be disclosed merely because they exist.</div></div>
  </>;
}

function PrivacyItem({ icon: Icon, title, text }: { icon: typeof Lock; title: string; text: string }) { return <section className="panel"><Icon size={23} color="#0b756c" /><h3 style={{ margin: "14px 0 7px" }}>{title}</h3><p className="small muted" style={{ margin: 0 }}>{text}</p></section>; }
function RoadmapItem({ title, now, later }: { title: string; now: string; later: string }) { return <div><h3>{title}</h3><p className="small"><span className="badge green">Implemented</span> {now}</p><p className="small"><span className="badge amber">Production</span> {later}</p></div>; }

function Empty({ icon: Icon, title, text, action, onClick }: { icon: typeof Send; title: string; text: string; action?: string; onClick?: () => void | Promise<void> }) {
  return <div style={{ textAlign: "center", padding: "30px 15px" }}><Icon size={32} color="#8c96aa" style={{ margin: "0 auto 12px" }} /><h3 style={{ marginBottom: 7 }}>{title}</h3><p className="small muted" style={{ maxWidth: 470, margin: "0 auto 16px" }}>{text}</p>{action && onClick && <button className="btn primary" onClick={() => void onClick()}>{action} <ArrowRight size={14} /></button>}</div>;
}

function StatusBadge({ status }: { status: string }) { const color = status === "active" ? "green" : status === "revoked" ? "red" : "amber"; return <span className={`badge ${color}`}>{status === "active" ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}{status}</span>; }
function roleLabel(role: Role) { return role === "citizen" ? "Demo citizen" : role === "officer" ? "Demo officer" : "Demo university verifier"; }
function humanize(value: string) { return value.replaceAll("_", " ").replaceAll(".", " · ").replace(/\b\w/g, (character) => character.toUpperCase()); }
function formatDate(value: string) {
  const includesTime = value.includes("T");
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric",
    ...(includesTime ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" as const } : {}),
    timeZone: "Asia/Kolkata"
  }).format(new Date(value));
}
function shortHash(value: string) { return value.length > 28 ? `${value.slice(0, 25)}…` : value; }
function getStage(state?: DemoState) { if (!state) return 1; if (state.verification?.accepted) return 6; if (state.presentation) return 5; if (state.credential) return 4; if (state.application.status === "reviewed") return 3; if (state.application.status === "submitted") return 3; if (state.application.status === "draft") return 1; return 2; }
function defaultReason(rel: Relationship) {
  if (rel.sourceName === "P KARTHIK") return "Approved using the matching synthetic university registry evidence chain; the ambiguous initial and officer judgment alone were not treated as proof.";
  if (rel.analysis.relationship === "exact_match") return "Expanded passport representation matches the proposed canonical name after normalization.";
  return "The simulated source attestation and expanded passport evidence support this relationship; human review completed.";
}
function scenarioDescription(scenario: Scenario) {
  const descriptions: Record<Scenario, string> = {
    valid: "Verify the intact minimum-disclosure transaction proof without consuming it in the lab.", replay: "Mark the nonce as already consumed, then submit the same transaction proof again.",
    wrongAudience: "Present a proof signed for demo-university.example to demo-bank.example.", expired: "Create a correctly signed transaction proof whose expiration is already in the past.",
    tampered: "Replace P KARTHIK with ANOTHER PERSON in the payload without re-signing it.", revoked: "Temporarily mark the underlying credential revoked before verification.",
    fakeVerifier: "Use a lookalike, unregistered domain; trusted citizen approval is disabled before proof issuance.", stolen: "Copy the issuer-signed token into a different demo session even though its other bindings are intact.",
    missingEvidence: "Attempt an officer approval of P KARTHIK in an isolated policy probe after removing the required university registry evidence.",
    excessiveRequest: "Submit an unrelated purpose and a complete-name-history field to the same strict server request parser used by the API."
  };
  return descriptions[scenario];
}
