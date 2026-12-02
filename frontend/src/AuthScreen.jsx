import { useState } from "react";
import { Wallet, ShieldCheck, UserRound, LogIn, UserPlus } from "lucide-react";

const API = "http://127.0.0.1:8001/api";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ full_name: "", email: "", password: "", account_number: "", account_type: "Savings", opening_balance: "0" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (key, value) => setForm(old => ({ ...old, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload = mode === "login" ? { email: form.email, password: form.password } : { ...form, opening_balance: Number(form.opening_balance) };
      const response = await fetch(API + endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to continue.");
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setForm(old => ({ ...old, password: "" }));
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand"><span className="auth-brand-icon"><Wallet size={22} /></span><b>northstar<span>.</span></b></div>
        <div className="auth-heading">
          <div className="auth-symbol">{mode === "login" ? <LogIn size={20}/> : <UserPlus size={20}/>}</div>
          <small>PERSONAL FINANCE WORKSPACE</small>
          <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p>{mode === "login" ? "Sign in to view your own account and transactions." : "Your account and transaction history will be kept separate from every other user."}</p>
        </div>
        <div className="auth-tabs">
          <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => switchMode("login")}>Sign in</button>
          <button type="button" className={mode === "register" ? "selected" : ""} onClick={() => switchMode("register")}>Create account</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {mode === "register" && <><label>Full name</label><input required minLength="2" maxLength="100" value={form.full_name} onChange={e => change("full_name", e.target.value)} placeholder="Your full name"/></>}
          <label>Email address</label>
          <input required type="email" autoComplete="username" value={form.email} onChange={e => change("email", e.target.value)} placeholder="you@example.com"/>
          <label>Password</label>
          <input required type="password" minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={e => change("password", e.target.value)} placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}/>
          {mode === "register" && <>
            <label>Unique bank account number</label>
            <input required minLength="4" maxLength="30" value={form.account_number} onChange={e => change("account_number", e.target.value)} placeholder="Enter a unique dummy number"/>
            <div className="auth-two">
              <div><label>Account type</label><select value={form.account_type} onChange={e => change("account_type", e.target.value)}><option>Savings</option><option>Current</option><option>Salary</option><option>Premium Savings</option></select></div>
              <div><label>Opening balance (INR)</label><input required type="number" min="0" step="0.01" value={form.opening_balance} onChange={e => change("opening_balance", e.target.value)}/></div>
            </div>
          </>}
          {error && <p className="auth-error">{error}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create my account"}</button>
        </form>
        {mode === "login" && <div className="demo-login"><div><ShieldCheck size={16}/><span><b>Existing local demo account</b><small>demo@northstar.local | Demo@12345</small></span></div><button type="button" onClick={() => setForm(old => ({ ...old, email: "demo@northstar.local", password: "Demo@12345" }))}>Use demo login</button></div>}
        <p className="auth-foot"><UserRound size={13}/> Each login can access only its own account data.</p>
      </div>
    </div>
  );
}
