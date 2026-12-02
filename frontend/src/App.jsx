import { useEffect, useMemo, useState } from "react";
import AuthScreen from "./AuthScreen";
import { Wallet, LayoutDashboard, ArrowLeftRight, Activity, Plus, Search, Bell, Sparkles, ArrowDownLeft, ArrowUpRight, TrendingUp, Bot, Send, X, Pencil, Trash2, ShieldCheck, LogOut } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";

const API = "http://127.0.0.1:8001/api";
const money = v => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const toDisplayText = value => {
 if (typeof value === "string") return value;
 if (typeof value === "number" || typeof value === "boolean") return String(value);
 if (Array.isArray(value)) return value.map(item => typeof item === "string" ? item : item?.text || "").filter(Boolean).join("\\n");
 if (value && typeof value === "object") return typeof value.text === "string" ? value.text : "The assistant returned an unsupported response format.";
 return "The assistant did not return a response.";
};
const colors = {Food:"#f59e0b",Shopping:"#8b5cf6",Travel:"#0ea5e9",Bills:"#ec4899",Salary:"#10b981","Other Income":"#64748b"};

export default function App(){
 const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem("northstar_user")||"null");}catch{return null;}});
 const [transactions,setTransactions]=useState([]),[summary,setSummary]=useState({}),[account,setAccount]=useState(null);
 const [page,setPage]=useState("Overview"),[search,setSearch]=useState(""),[filter,setFilter]=useState("All");
 const [modal,setModal]=useState(false),[editing,setEditing]=useState(null),[chat,setChat]=useState(false);
 const [setupOpen,setSetupOpen]=useState(false);
 const [chatInput,setChatInput]=useState(""),[notice,setNotice]=useState(""),[loading,setLoading]=useState(true),[chatBusy,setChatBusy]=useState(false);
 const [messages,setMessages]=useState([{role:"assistant",text:"Hi! I can help you understand your balance, income, expenses, and transaction history."}]);

 async function loadData(){
  try{
   const headers={"X-User-ID":String(user.id)};
   const r=await Promise.all([fetch(API+"/transactions",{headers}),fetch(API+"/summary",{headers}),fetch(API+"/accounts",{headers})]);
   if(r.some(x=>!x.ok))throw Error("API unavailable");
   setTransactions(await r[0].json());setSummary(await r[1].json());
   const a=await r[2].json();
   setAccount(a[0]||null);
   setNotice("");
  }catch{setNotice("Backend not connected. Start FastAPI to load your banking data.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{if(user)loadData();},[user]);
 const visible=useMemo(()=>transactions.filter(t=>(t.title+" "+t.category).toLowerCase().includes(search.toLowerCase())&&(filter==="All"||t.type===filter.toLowerCase())),[transactions,search,filter]);
 const chart=useMemo(()=>{
  const g={};[...transactions].reverse().forEach(t=>{const d=new Date(t.date).toLocaleDateString("en-IN",{day:"2-digit",month:"short"});if(!g[d])g[d]={day:d,income:0,expenses:0};g[d][t.type==="income"?"income":"expenses"]+=t.amount;});return Object.values(g).slice(-7);
 },[transactions]);
 const categories=Object.entries(summary.category_totals||{}).map(([name,value])=>({name,value,color:colors[name]||"#94a3b8"}));

 async function saveAccountSetup(form){
  if(!account)throw Error("No account is available to configure.");
  const response=await fetch(API+"/accounts/"+account.id,{
   method:"PUT",headers:{"Content-Type":"application/json","X-User-ID":String(user.id)},
   body:JSON.stringify({...form,opening_balance:Number(form.opening_balance)})
  });
  const data=await response.json();
  if(!response.ok)throw Error(data.detail||"Could not save account details");
  setAccount(data);
  setSetupOpen(false);
  await loadData();
 }
 async function save(form){
  const payload={...form,amount:Number(form.amount),date:new Date(form.date).toISOString()};
  const url=editing?API+"/transactions/"+editing.id:API+"/transactions";
  const r=await fetch(url,{method:editing?"PUT":"POST",headers:{"Content-Type":"application/json","X-User-ID":String(user.id)},body:JSON.stringify(payload)});
  if(!r.ok){const e=await r.json();throw Error(e.detail||"Could not save transaction");}
  setModal(false);setEditing(null);await loadData();
 }
 async function remove(id){
  if(!window.confirm("Delete this transaction? The account balance will be adjusted."))return;
  const r=await fetch(API+"/transactions/"+id,{method:"DELETE",headers:{"X-User-ID":String(user.id)}});if(r.ok)loadData();
 }
 async function ask(e){
  e.preventDefault();
  const q=chatInput.trim();
  if(!q||chatBusy)return;

  const history=messages.slice(1).slice(-20).map(({role,text})=>({role,content:text}));
  setMessages(old=>[...old,{role:"user",text:q}]);
  setChatInput("");
  setChatBusy(true);

  try{
   const response=await fetch(API+"/chat",{
    method:"POST",
    headers:{"Content-Type":"application/json","X-User-ID":String(user.id)},
    body:JSON.stringify({message:q,history})
   });
   const data=await response.json();
   if(!response.ok)throw Error(data.detail||"The assistant could not respond.");
   setMessages(old=>[...old,{role:"assistant",text:toDisplayText(data.answer)}]);
  }catch(error){
   setMessages(old=>[...old,{role:"assistant",text:"Sorry, I couldn't reach the assistant. "+error.message}]);
  }finally{
   setChatBusy(false);
  }
 }
 const accountInitials=(account?.holder_name||"").trim().split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase();
 const nav=[["Overview",LayoutDashboard],["Transactions",ArrowLeftRight],["Analytics",Activity]];
 const edit=t=>{setEditing(t);setModal(true);};
 const add=()=>{setEditing(null);setModal(true);};
 const logout=()=>{localStorage.removeItem("northstar_user");setUser(null);setAccount(null);setTransactions([]);setSummary({});setMessages([{role:"assistant",text:"Hi! I can help you understand your balance, income, expenses, and transaction history."}]);};
 if(!user)return <AuthScreen onAuthenticated={loggedInUser=>{localStorage.setItem("northstar_user",JSON.stringify(loggedInUser));setUser(loggedInUser);}}/>;


 return <div className="shell">
  <aside className="sidebar">
   <div className="brand"><span className="brand-icon"><Wallet size={20}/></span><b>northstar<span>.</span></b></div>
   <small className="section-label">WORKSPACE</small>
   <nav>{nav.map(([n,I])=><button key={n} className={"nav "+(page===n?"active":"")} onClick={()=>setPage(n)}><I size={18}/>{n}</button>)}</nav>
   <div className="side-bottom"><div className="help"><ShieldCheck size={20}/><b>Your money, in focus.</b><p>A clearer view of every rupee.</p></div><div className="profile"><div className="avatar">{accountInitials||"--"}</div><div><b>{account?.holder_name||"No account"}</b><small>{account?.account_type||"Account not available"}</small></div></div></div>
  </aside>
  <main>
   <header className="topbar"><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-right"><span className="secure"><i/> Local demo session</span><Search size={18}/><Bell size={18}/><button className="logout" onClick={logout}><LogOut size={15}/> Sign out</button><div className="avatar">{accountInitials||"--"}</div></div></header>
   <div className="content">
    <div className="heading"><div><small className="eyebrow">PERSONAL FINANCE</small><h1>{page==="Overview"?account?.holder_name ? `Good morning, ${account.holder_name.split(" ")[0]}` : "Welcome":page}</h1><p>{page==="Overview"?"Here's what's happening with your money today.":"A simple view of your financial activity."}</p></div><div className="actions"><button className="secondary" onClick={()=>setSetupOpen(true)}>Account setup</button><button className="secondary" onClick={()=>setChat(true)}><Sparkles size={15}/> Ask assistant</button><button className="primary" onClick={add}><Plus size={16}/> Add transaction</button></div></div>
    {notice&&<div className="notice">{notice}</div>}
    {loading?<div className="empty">Loading your account...</div>:<>
     {page==="Overview"&&<>
      <section className="stats">
       <div className="balance"><div className="stat-label">Total balance <Wallet size={18}/></div><strong>{money(summary.balance)}</strong><div className="balance-foot"><span>Account balance</span><span>{account?.account_number||"No account"}</span></div></div>
       <Stat title="Total income" value={money(summary.income)} note="Money received" tone="green" icon={ArrowDownLeft}/>
       <Stat title="Total expenses" value={money(summary.expenses)} note="Money spent" tone="orange" icon={ArrowUpRight}/>
       <Stat title="Net savings" value={money(summary.savings)} note="Income minus expenses" tone="purple" icon={TrendingUp}/>
      </section>
      <section className="grid">
       <div className="panel"><PanelTitle title="Cash flow" subtitle="Your income and expenses over recent activity"/><div className="legend"><span>Income</span><span>Expenses</span></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{top:10,right:8,left:-18,bottom:0}}><defs><linearGradient id="inc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16a879" stopOpacity=".2"/><stop offset="100%" stopColor="#16a879" stopOpacity="0"/></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#edf0f4"/><XAxis dataKey="day" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false} tickFormatter={v=>v>=1000?v/1000+"k":v}/><Tooltip formatter={money}/><Area dataKey="income" stroke="#16a879" fill="url(#inc)"/><Area dataKey="expenses" stroke="#f0a43c" fill="#f0a43c" fillOpacity=".08"/></AreaChart></ResponsiveContainer></div></div>
       <div className="panel"><PanelTitle title="Spending breakdown" subtitle="Where your money goes"/>{categories.length?<><div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories} dataKey="value" innerRadius={58} outerRadius={83} paddingAngle={4} stroke="none">{categories.map(c=><Cell key={c.name} fill={c.color}/>)}</Pie><Tooltip formatter={money}/></PieChart></ResponsiveContainer><div className="donut-center"><b>{money(summary.expenses)}</b><small>Total spent</small></div></div><div className="category-list">{categories.slice(0,4).map(c=><div key={c.name}><span><i style={{background:c.color}}/>{c.name}</span><b>{money(c.value)}</b></div>)}</div></>:<div className="empty">No expense data yet.</div>}</div>
      </section>
      <TransactionTable items={transactions.slice(0,5)} edit={edit} remove={remove} seeAll={()=>setPage("Transactions")}/>
     </>}
     {page==="Transactions"&&<div className="panel"><div className="panel-head"><PanelTitle title="All transactions" subtitle="Review and manage your account activity"/><button className="primary small" onClick={add}><Plus size={15}/> Add new</button></div><div className="toolbar"><div className="search"><Search size={16}/><input placeholder="Search transactions..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="filters">{["All","Income","Expense"].map(f=><button className={filter===f?"chosen":""} key={f} onClick={()=>setFilter(f)}>{f}</button>)}</div></div><TransactionTable items={visible} edit={edit} remove={remove} standalone/></div>}
     {page==="Analytics"&&<section className="grid"><div className="panel"><PanelTitle title="Income vs expenses" subtitle="Activity from your transaction history"/><div className="chart tall"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><CartesianGrid strokeDasharray="3 5" vertical={false}/><XAxis dataKey="day"/><YAxis/><Tooltip formatter={money}/><Area dataKey="income" stroke="#16a879" fill="#16a879" fillOpacity=".1"/><Area dataKey="expenses" stroke="#f0a43c" fill="#f0a43c" fillOpacity=".1"/></AreaChart></ResponsiveContainer></div></div><div className="panel"><PanelTitle title="Financial snapshot"/><div className="snapshot"><p>Total income <b>{money(summary.income)}</b></p><p>Total expenses <b>{money(summary.expenses)}</b></p><p>Net savings <b>{money(summary.savings)}</b></p><p>Transactions <b>{summary.transaction_count||0}</b></p></div></div></section>}
    </>}
    <footer>Copyright 2026 Northstar Banking <span><ShieldCheck size={13}/> Demo data stays on this device</span></footer>
   </div>
  </main>
  {setupOpen&&account&&<AccountSetupModal account={account} close={()=>setSetupOpen(false)} save={saveAccountSetup} firstTime={account.holder_name==="Demo User"}/>}
  {modal&&<TransactionModal transaction={editing} close={()=>{setModal(false);setEditing(null);}} save={save}/>}
  {chat&&<div className="chat-backdrop"><section className="chat"><header><div className="chat-brand"><Bot size={20}/><div><b>Northstar assistant</b><small>Gemini | LangGraph</small></div></div><button onClick={()=>setChat(false)}><X size={19}/></button></header><div className="chat-welcome"><Sparkles size={22}/><h3>Your money, understood.</h3><p>Ask questions about your spending and transactions.</p></div><div className="messages">{messages.map((m,i)=><div className={"message "+m.role} key={i}>{toDisplayText(m.text)}</div>)}</div><form className="chat-form" onSubmit={ask}><input value={chatInput} onChange={e=>setChatInput(e.target.value)} disabled={chatBusy} placeholder="Ask about your transactions..."/><button type="submit" disabled={chatBusy||!chatInput.trim()}><Send size={17}/></button></form><small className="chat-note">{chatBusy?"Northstar is thinking...":"Powered by Gemini + LangGraph | Read-only banking data"}</small></section></div>}
 </div>;
}


function AccountSetupModal({account,close,save,firstTime}){
 const [form,setForm]=useState({
  holder_name:firstTime?"":account.holder_name,
  account_number:firstTime?"":account.account_number,
  account_type:account.account_type||"Savings",
  opening_balance:String(account.opening_balance??0)
 });
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const change=(key,value)=>setForm(old=>({...old,[key]:value}));
 async function submit(e){
  e.preventDefault();setBusy(true);setError("");
  try{
   await save({...form,opening_balance:Number(form.opening_balance)});
  }catch(err){setError(err.message);}
  finally{setBusy(false);}
 }
 return <div className="modal-back"><form className="modal setup-modal" onSubmit={submit}>
  <div className="modal-head"><div><small>{firstTime?"WELCOME TO NORTHSTAR":"ACCOUNT DETAILS"}</small><h2>{firstTime?"Set up your account":"Edit account details"}</h2></div>{!firstTime&&<button type="button" onClick={close}><X size={18}/></button>}</div>
  <p className="setup-intro">Enter the details you want this local finance tracker to display.</p>
  <label>Account holder name</label><input required minLength="2" maxLength="100" placeholder="e.g. Hitesh Koushal" value={form.holder_name} onChange={e=>change("holder_name",e.target.value)}/>
  <label>Account number (use a masked or dummy value)</label><input required minLength="4" maxLength="30" placeholder="e.g. XXXX XXXX 1234" value={form.account_number} onChange={e=>change("account_number",e.target.value)}/>
  <label>Account type</label><select value={form.account_type} onChange={e=>change("account_type",e.target.value)}><option>Savings</option><option>Current</option><option>Salary</option><option>Premium Savings</option></select>
  <label>Opening balance (INR)</label><input required type="number" min="0" step="0.01" value={form.opening_balance} onChange={e=>change("opening_balance",e.target.value)}/>
  {firstTime&&<p className="setup-hint">This project includes example transactions for testing. They are sample data, not imported bank statements.</p>}
  {error&&<p className="error">{error}</p>}
  <div className="modal-actions">{!firstTime&&<button type="button" className="secondary" onClick={close}>Cancel</button>}<button className="primary" disabled={busy}>{busy?"Saving...":"Save account details"}</button></div>
 </form></div>;
}

function Stat({title,value,note,tone,icon:Icon}){return <div className="stat"><div>{title}<span className={"stat-icon "+tone}><Icon size={17}/></span></div><b>{value}</b><small>{note}</small></div>}
function PanelTitle({title,subtitle}){return <div className="panel-title"><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>}
function TransactionTable({items,edit,remove,seeAll,standalone=false}){
 return <div className="panel transactions"><div className="panel-head"><PanelTitle title={standalone?"":"Recent transactions"} subtitle={standalone?"":"Your latest account activity"}/>{!standalone&&<button className="link" onClick={seeAll}>View all</button>}</div><div className="table-wrap"><table><thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th><th></th></tr></thead><tbody>{items.map(t=><tr key={t.id}><td><div className="transaction-name"><span className={"transaction-direction "+(t.type==="income"?"in":"out")}>{t.type==="income"?"IN":"OUT"}</span><b>{t.title}</b></div><small>Ref. #{String(t.id).padStart(5,"0")}</small></td><td><span className="pill">{t.category}</span></td><td>{new Date(t.date).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}</td><td className={t.type}>{t.type==="income"?"+":"-"}{money(t.amount)}</td><td><span className="status">Completed</span></td><td><button className="row-btn" onClick={()=>edit(t)} title="Edit"><Pencil size={14}/></button><button className="row-btn" onClick={()=>remove(t.id)} title="Delete"><Trash2 size={14}/></button></td></tr>)}</tbody></table>{!items.length&&<div className="empty">No transactions found.</div>}</div></div>;
}
function TransactionModal({transaction,close,save}){
 const [form,setForm]=useState({title:transaction?.title||"",amount:transaction?.amount||"",type:transaction?.type||"expense",category:transaction?.category||"Food",description:transaction?.description||"",date:transaction?new Date(transaction.date).toISOString().slice(0,16):new Date().toISOString().slice(0,16)});
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const change=(k,v)=>setForm(old=>({...old,[k]:v}));
 async function submit(e){e.preventDefault();setBusy(true);setError("");try{await save(form);}catch(err){setError(err.message);}finally{setBusy(false);}}
 return <div className="modal-back" onMouseDown={e=>e.target===e.currentTarget&&close()}><form className="modal" onSubmit={submit}><div className="modal-head"><div><small>ACCOUNT ACTIVITY</small><h2>{transaction?"Edit transaction":"Add transaction"}</h2></div><button type="button" onClick={close}><X size={18}/></button></div><label>Transaction type</label><div className="type-choice"><button type="button" className={form.type==="expense"?"on":""} onClick={()=>change("type","expense")}>OUT - Expense</button><button type="button" className={form.type==="income"?"on income":""} onClick={()=>change("type","income")}>IN - Income</button></div><label>Description</label><input required minLength="2" placeholder="e.g. Grocery shopping" value={form.title} onChange={e=>change("title",e.target.value)}/><div className="two"><div><label>Amount (INR)</label><input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>change("amount",e.target.value)}/></div><div><label>Category</label><select value={form.category} onChange={e=>change("category",e.target.value)}>{["Food","Shopping","Travel","Bills","Salary","Other Income","Health","Education","Entertainment","Other"].map(c=><option key={c}>{c}</option>)}</select></div></div><label>Date and time</label><input type="datetime-local" value={form.date} onChange={e=>change("date",e.target.value)}/><label>Notes (optional)</label><textarea rows="2" value={form.description} onChange={e=>change("description",e.target.value)}/>{error&&<p className="error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy?"Saving...":transaction?"Save changes":"Add transaction"}</button></div></form></div>;
}
