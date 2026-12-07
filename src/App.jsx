import { useEffect, useState } from 'react'
import { BarChart, Bar, CartesianGrid, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { AlertTriangle, ArrowRight, Bell, Building2, CheckCircle2, ClipboardCheck, Clock3, GraduationCap, LayoutDashboard, MapPin, Menu, MessageSquareWarning, Search, Settings, ShieldCheck, Wrench, X } from 'lucide-react'
import { initialComplaints, staff } from './data'
import { calculateFixRisk, classifyComplaint, findRecurringIssues, findSimilarComplaints } from './intelligence'
import { complaintToDatabaseRow, databaseRowToComplaint, isSupabaseConfigured, supabase } from './supabase'

const statusClass = (status) => status.toLowerCase().replaceAll(' ', '-')

function App() {
  const [view, setView] = useState('landing')
  const [complaints, setComplaints] = useState(() => JSON.parse(localStorage.getItem('campuspulse-complaints') || 'null') || initialComplaints)
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [intendedView, setIntendedView] = useState('student')
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [productionReady, setProductionReady] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      localStorage.setItem('campuspulse-complaints', JSON.stringify(complaints))
    }
  }, [complaints])

  useEffect(() => {
    if (!isSupabaseConfigured || !session) return
    let active = true
    const loadProduction = async () => {
      setAuthLoading(true)
      const [profileResult, complaintResult] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
        supabase.from('complaints').select('*').order('created_at', { ascending: false }),
      ])
      if (!active) return
      if (profileResult.data) setProfile(profileResult.data)
      if (!profileResult.error) setAuthLoading(false)
      if (!complaintResult.error) setComplaints((complaintResult.data || []).map(databaseRowToComplaint))
      setProductionReady(!profileResult.error && !complaintResult.error)
    }
    loadProduction()
    return () => { active = false }
  }, [session])

  useEffect(() => {
    if (!isSupabaseConfigured || !session || !profile?.institution_id || !productionReady) return
    const sync = async () => {
      const rows = complaints.map((item) => complaintToDatabaseRow(item, profile.institution_id))
      await supabase.from('complaints').upsert(rows, { onConflict: 'id' })
      const assignments = complaints
        .filter((item) => item.assignedTo && item.assignedTo !== 'Unassigned')
        .map((item) => ({ institution_id: profile.institution_id, complaint_id: item.id, department: item.department }))
      if (assignments.length) await supabase.from('assignments').upsert(assignments, { onConflict: 'complaint_id' })
    }
    sync()
  }, [complaints, profile, session, productionReady])

  const enterPortal = (requestedView) => {
    if (!isSupabaseConfigured) {
      setView(requestedView)
      return
    }
    setIntendedView(requestedView)
    if (!session) {
      setAuthOpen(true)
      return
    }
    if (profile && profile.role !== 'admin' && requestedView !== profile.role) {
      setView(profile.role)
      return
    }
    setView(requestedView)
  }

  const handleAuthenticated = (nextSession, nextProfile) => {
    setSession(nextSession)
    setProfile(nextProfile)
    setAuthOpen(false)
    setView(nextProfile?.role || intendedView)
  }

  const logout = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setView('landing')
  }

  if (authLoading && view === 'landing') return <Landing enterDemo={enterPortal} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
  if (view === 'landing') return <><Landing enterDemo={enterPortal} menuOpen={menuOpen} setMenuOpen={setMenuOpen}/>{authOpen && <AuthModal intendedView={intendedView} onClose={() => setAuthOpen(false)} onAuthenticated={handleAuthenticated}/>}</>
  return <div className="app-shell"><Sidebar view={view} setView={enterPortal} onLogout={logout} profile={profile}/><main className="main-area"><Topbar view={view} setView={enterPortal} onLogout={logout}/>{view === 'student' && <StudentPortal complaints={complaints} setComplaints={setComplaints} profile={profile}/>} {view === 'admin' && <AdminPortal complaints={complaints} setComplaints={setComplaints}/>} {view === 'staff' && <StaffPortal complaints={complaints} setComplaints={setComplaints} profile={profile}/>}</main></div>
}

function AuthModal({ intendedView, onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState(intendedView)
  const [institutionId, setInstitutionId] = useState(import.meta.env.VITE_SUPABASE_INSTITUTION_ID || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
        const { data: nextProfile, error: profileError } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
        if (profileError) throw profileError
        if (!nextProfile) throw new Error('No role profile found for this account.')
        onAuthenticated(data.session, nextProfile)
      } else {
        if (!institutionId) throw new Error('Institution ID is required for registration.')
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, role, institution_id: institutionId } },
        })
        if (signUpError) throw signUpError
        if (!data.session) throw new Error('Registration created. Confirm the email, then log in.')
        const { data: nextProfile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
        onAuthenticated(data.session, nextProfile)
      }
    } catch (caught) {
      setError(caught.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><form className="complaint-modal auth-modal" onSubmit={submit}><div className="modal-heading"><div><small>SECURE PORTAL</small><h2>{mode === 'login' ? 'Sign in to CampusPulse' : 'Create your account'}</h2></div><button type="button" onClick={onClose}><X/></button></div>{mode === 'register' && <label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} required/></label>}<label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required/></label><label>Password<input type="password" minLength="6" value={password} onChange={(event) => setPassword(event.target.value)} required/></label>{mode === 'register' && <><label>Institution ID<input value={institutionId} onChange={(event) => setInstitutionId(event.target.value)} required/></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="student">Student</option><option value="staff">Maintenance staff</option><option value="admin">Administrator</option></select></label></>}{error && <p className="form-error"><AlertTriangle size={15}/>{error}</p>}<button type="submit" className="primary-btn auth-submit" disabled={busy}>{busy ? 'Please wait' : mode === 'login' ? 'Sign in' : 'Create account'}</button><button type="button" className="auth-switch" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New to CampusPulse? Create account' : 'Already registered? Sign in'}</button></form></div>
}

function Landing({ enterDemo, menuOpen, setMenuOpen }) {
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({behavior:'smooth'})
  return <div className="landing">
    <nav className="landing-nav"><button className="brand" onClick={() => window.scrollTo({top:0,behavior:'smooth'})}><span className="brand-mark"><Building2 size={20}/></span><span>Campus<span>Pulse</span></span></button><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen?<X/>:<Menu/>}</button><div className={`nav-links ${menuOpen?'open':''}`}><button onClick={() => scrollTo('problem')}>Why CampusPulse</button><button onClick={() => scrollTo('features')}>Features</button><button onClick={() => scrollTo('roles')}>Portals</button><button className="nav-demo" onClick={() => enterDemo('student')}>Explore demo <ArrowRight size={16}/></button></div></nav>
    <section className="hero-section"><div className="hero-copy"><div className="eyebrow"><span></span> Intelligent campus operations</div><h1>Turn campus problems into <em>smart solutions.</em></h1><p>CampusPulse connects students, maintenance teams and administrators in one accountable workflow built for faster, safer fixes.</p><div className="hero-actions"><button className="primary-btn" onClick={() => enterDemo('student')}>Open student portal <ArrowRight size={17}/></button><button className="secondary-btn" onClick={() => enterDemo('admin')}>View admin dashboard</button></div><div className="trust-row"><span><CheckCircle2 size={15}/> Role-based workflows</span><span><CheckCircle2 size={15}/> Transparent intelligence</span></div></div>
      <div className="hero-visual"><div className="preview-shell"><div className="preview-sidebar"><span className="mini-logo"><Building2 size={15}/></span><i></i><i></i><i></i><i></i></div><div className="preview-content"><div className="preview-head"><div><small>Sample campus overview</small><strong>Operations</strong></div><span className="avatar">AS</span></div><div className="preview-stats"><div><span>Total reports</span><strong>128</strong><small className="up">+12 this week</small></div><div><span>In progress</span><strong>18</strong><small>Needs attention</small></div><div><span>Resolved</span><strong>94</strong><small className="up">74% completion</small></div></div><div className="preview-grid"><div className="preview-chart"><small>Resolution trend</small><div className="chart-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div><div className="preview-alert"><AlertTriangle size={18}/><div><strong>Recurring issue</strong><small>Room 204 · Projector</small></div></div></div></div></div></div></section>
    <section className="problem-band" id="problem"><div><small>THE CHALLENGE</small><h2>Campus maintenance gets lost between channels.</h2></div><div className="problem-list"><span><b>01</b> Reports arrive across chats and calls</span><span><b>02</b> Teams duplicate work on the same issue</span><span><b>03</b> Leaders lack reliable infrastructure history</span></div></section>
    <section className="roles-section" id="roles"><div className="section-heading"><div><small>ONE WORKFLOW</small><h2>Built for every campus team</h2></div><p>From the first report to verified resolution, everyone sees the same clear picture.</p></div><div className="role-grid"><article><span className="role-icon student"><GraduationCap/></span><h3>Students</h3><p>Report issues in under a minute and follow every status update.</p><button onClick={() => enterDemo('student')}>Open portal <ArrowRight size={15}/></button></article><article><span className="role-icon staff"><Wrench/></span><h3>Maintenance</h3><p>Receive assigned work, update progress and record resolution notes.</p><button onClick={() => enterDemo('staff')}>Open workspace <ArrowRight size={15}/></button></article><article><span className="role-icon admin"><LayoutDashboard/></span><h3>Administrators</h3><p>Prioritise operations and spot recurring infrastructure failures.</p><button onClick={() => enterDemo('admin')}>Open dashboard <ArrowRight size={15}/></button></article></div></section>
    <section className="features-section" id="features"><div className="section-heading"><div><small>DECISION INTELLIGENCE</small><h2>From report to action</h2></div></div><div className="feature-grid"><article><span>01</span><h3>Smart classification</h3><p>Rules recommend the category, department, priority and a practical next action.</p></article><article><span>02</span><h3>Duplicate detection</h3><p>Similar descriptions at the same location are flagged for administrator review.</p></article><article><span>03</span><h3>Recurring analysis</h3><p>Repeated failures reveal locations and equipment needing deeper inspection.</p></article><article><span>04</span><h3>Workload visibility</h3><p>Track overdue work, resolution time and department performance from live records.</p></article></div></section>
    <footer><div className="brand"><span className="brand-mark"><Building2 size={20}/></span><span>Campus<span>Pulse</span></span></div><p>Smarter campus operations.</p><button onClick={() => enterDemo('admin')}>Explore demo <ArrowRight size={16}/></button></footer>
  </div>
}

function Sidebar({view,setView,onLogout,profile}){const items=view==='student'?[{icon:LayoutDashboard,label:'Overview'},{icon:MessageSquareWarning,label:'My complaints'}]:view==='staff'?[{icon:LayoutDashboard,label:'Assigned tasks'},{icon:ClipboardCheck,label:'History'}]:[{icon:LayoutDashboard,label:'Overview'},{icon:MessageSquareWarning,label:'Complaints'},{icon:Building2,label:'Assets'}];return <aside className="sidebar"><button className="brand sidebar-brand" onClick={()=>setView('landing')}><span className="brand-mark"><Building2 size={19}/></span><span>Campus<span>Pulse</span></span></button><nav>{items.map((item,index)=><button key={item.label} className={index===0?'active':''}><item.icon size={18}/>{item.label}</button>)}</nav><div className="sidebar-bottom"><button onClick={()=>setView('landing')}><Settings size={18}/> Exit portal</button><button onClick={onLogout}><X size={18}/> Logout</button><div className="profile"><span>{(profile?.full_name || (view==='student'?'Aarav Shah':view==='staff'?'R. Mehta':'Admin Team')).split(' ').map(word=>word[0]).join('').slice(0,2).toUpperCase()}</span><div><strong>{profile?.full_name || (view==='student'?'Aarav Shah':view==='staff'?'R. Mehta':'Admin Team')}</strong><small>{profile?.role || view} account</small></div></div></div></aside>}

function Topbar({view,setView,onLogout}){return <header className="topbar"><div><small>CampusPulse</small><h1>{view==='student'?'Student dashboard':view==='staff'?'Maintenance workspace':'Administrator dashboard'}</h1></div><div className="top-actions"><div className="portal-switch"><button className={view==='student'?'active':''} onClick={()=>setView('student')}>Student</button><button className={view==='staff'?'active':''} onClick={()=>setView('staff')}>Staff</button><button className={view==='admin'?'active':''} onClick={()=>setView('admin')}>Admin</button></div><button className="icon-btn" aria-label="Notifications"><Bell size={18}/><span></span></button><button className="icon-btn" aria-label="Logout" onClick={onLogout}><X size={17}/></button></div></header>}

function StudentPortal({complaints,setComplaints,profile}){const[showForm,setShowForm]=useState(false);const[submitted,setSubmitted]=useState(null);const[error,setError]=useState('');const[form,setForm]=useState({building:'',floor:'',room:'',description:''});const studentName = profile?.full_name || 'Aarav Shah'
const own=complaints.filter(i=>i.student==='Aarav Shah'||i.student===studentName);const submit=e=>{e.preventDefault();if(!form.building||!form.floor||!form.room||form.description.trim().length<10){setError('Complete the location fields and describe the issue in at least 10 characters.');return}const intelligence=classifyComplaint(form.description);const similar=findSimilarComplaints(form,complaints);const next={id:`CP-${1049+complaints.length-6}`,title:form.description.length>38?`${form.description.slice(0,38)}...`:form.description,description:form.description,building:form.building,floor:form.floor,room:form.room,category:intelligence.category,department:intelligence.department,priority:intelligence.priority,status:'Pending',student:studentName,createdAt:new Date().toISOString(),assignedTo:'Unassigned',duplicateCount:similar.length+1};setComplaints(items=>[next,...items]);setSubmitted({...next,intelligence,duplicates:similar.length});setForm({building:'',floor:'',room:'',description:''});setShowForm(false)};return <div className="portal-content"><div className="content-heading"><div><small>MY CAMPUS</small><h2>Good morning, Aarav</h2></div><button className="primary-btn" onClick={()=>setShowForm(true)}><MessageSquareWarning size={17}/> Report an issue</button></div>{submitted&&<div className="success-banner"><CheckCircle2 size={20}/><div><strong>Complaint {submitted.id} submitted</strong><p>{submitted.intelligence.category} · {submitted.intelligence.department} · {submitted.intelligence.priority} priority{submitted.duplicates?` · ${submitted.duplicates} possible duplicate(s) detected`:''}</p></div><button onClick={()=>setSubmitted(null)}><X size={16}/></button></div>}<div className="student-stats"><div><span><Clock3/> Pending</span><strong>{own.filter(i=>i.status==='Pending').length}</strong></div><div><span><Wrench/> In progress</span><strong>{own.filter(i=>i.status==='In Progress').length}</strong></div><div><span><CheckCircle2/> Resolved</span><strong>{own.filter(i=>i.status==='Resolved').length}</strong></div></div><section className="table-card"><div className="card-heading"><div><h3>My complaints</h3><p>Track progress and resolution updates</p></div><button className="filter-btn"><Search size={16}/> Search</button></div><div className="complaint-list">{own.length?own.map(item=><div className="complaint-row" key={item.id}><div className="complaint-icon"><Wrench size={18}/></div><div className="complaint-main"><div><strong>{item.title}</strong><small>{item.id}</small></div><p><MapPin size={13}/>{item.building} · {item.room}</p></div><div className="complaint-meta"><span className={`priority ${item.priority.toLowerCase()}`}>{item.priority}</span><span className={`status ${statusClass(item.status)}`}><i></i>{item.status}</span></div></div>):<div className="empty-state"><CheckCircle2/><h3>No complaints submitted</h3><p>Use “Report an issue” to create your first maintenance request.</p></div>}</div></section>{showForm&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowForm(false)}><form className="complaint-modal" onSubmit={submit}><div className="modal-heading"><div><small>NEW REQUEST</small><h2>Report a campus issue</h2></div><button type="button" onClick={()=>setShowForm(false)}><X/></button></div><label>Building<select value={form.building} onChange={e=>setForm({...form,building:e.target.value})}><option value="">Select building</option><option>Main Academic Block</option><option>Science Block</option><option>Library</option><option>Hostel A</option></select></label><div className="form-grid"><label>Floor<select value={form.floor} onChange={e=>setForm({...form,floor:e.target.value})}><option value="">Select floor</option><option>Ground Floor</option><option>First Floor</option><option>Second Floor</option><option>Third Floor</option></select></label><label>Room / Area<input value={form.room} onChange={e=>setForm({...form,room:e.target.value})} placeholder="e.g. 204 or Washroom"/></label></div><label>Describe the issue<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Be specific about what is happening and where..." rows="5"/></label>{error&&<p className="form-error"><AlertTriangle size={15}/>{error}</p>}<div className="modal-actions"><button type="button" className="secondary-btn" onClick={()=>setShowForm(false)}>Cancel</button><button type="submit" className="primary-btn">Submit complaint <ArrowRight size={16}/></button></div></form></div>}</div>}

function AdminPortal({complaints,setComplaints}){const[filter,setFilter]=useState('All');const pending=complaints.filter(i=>i.status==='Pending').length;const progress=complaints.filter(i=>i.status==='In Progress').length;const resolved=complaints.filter(i=>i.status==='Resolved').length;const recurring=findRecurringIssues(complaints);const visible=filter==='All'?complaints:complaints.filter(i=>i.priority===filter);const departmentData=['Plumbing Maintenance','Electrical Maintenance','IT Support','General Maintenance'].map(name=>({name:name.replace(' Maintenance','').replace('IT Support','IT'),value:complaints.filter(i=>i.department===name).length}));const trend=[{name:'Mon',value:12},{name:'Tue',value:18},{name:'Wed',value:15},{name:'Thu',value:24},{name:'Fri',value:21},{name:'Sat',value:17},{name:'Sun',value:21}];const update=(id,changes)=>setComplaints(items=>items.map(item=>item.id===id?{...item,...changes}:item));return <div className="portal-content admin-content"><div className="content-heading"><div><small>OPERATIONS OVERVIEW</small><h2>Campus health</h2></div><button className="secondary-btn"><Clock3 size={16}/> Last updated now</button></div><div className="metric-grid"><Metric label="Total complaints" value={complaints.length} detail="All records" icon={MessageSquareWarning}/><Metric label="Pending" value={pending} detail="Awaiting assignment" icon={Clock3} tone="amber"/><Metric label="In progress" value={progress} detail="Being resolved" icon={Wrench} tone="blue"/><Metric label="Resolved" value={resolved} detail="Closed requests" icon={CheckCircle2} tone="green"/><Metric label="High + critical" value={complaints.filter(i=>['High','Critical'].includes(i.priority)).length} detail="Priority queue" icon={AlertTriangle} tone="red"/></div><div className="admin-grid"><section className="chart-card"><div className="card-heading"><div><h3>Complaint trend</h3><p>Reports received this week</p></div></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={trend}><CartesianGrid stroke="#edf1f5" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="value" stroke="#2467c9" strokeWidth={3} dot={{r:4,fill:'#2467c9',strokeWidth:2,stroke:'#fff'}}/></LineChart></ResponsiveContainer></div></section><section className="chart-card"><div className="card-heading"><div><h3>Department load</h3><p>Open complaints by team</p></div></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={departmentData} layout="vertical"><CartesianGrid stroke="#edf1f5" horizontal={false}/><XAxis type="number" axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" width={72} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="value" fill="#2467c9" radius={[0,4,4,0]} barSize={15}/></BarChart></ResponsiveContainer></div></section></div><section className="table-card"><div className="card-heading"><div><h3>Complaint management</h3><p>Review, assign and update maintenance requests</p></div><div className="filter-tabs">{['All','Critical','High','Medium','Low'].map(item=><button key={item} className={filter===item?'active':''} onClick={()=>setFilter(item)}>{item}</button>)}</div></div><div className="admin-table"><div className="table-header"><span>Complaint</span><span>Location</span><span>Priority</span><span>Department</span><span>Assignee</span><span>Status</span></div>{visible.map(item=><div className="table-row" key={item.id}><div><strong>{item.title}</strong><small>{item.id}</small></div><div><strong>{item.building}</strong><small>{item.room}</small></div><select value={item.priority} onChange={e=>update(item.id,{priority:e.target.value})}><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select><select value={item.department} onChange={e=>update(item.id,{department:e.target.value})}><option>Electrical Maintenance</option><option>Plumbing Maintenance</option><option>IT Support</option><option>General Maintenance</option><option>Campus Safety</option></select><select value={item.assignedTo} onChange={e=>update(item.id,{assignedTo:e.target.value})}><option>Unassigned</option>{staff.map(person=><option key={person.name}>{person.name}</option>)}</select><select value={item.status} onChange={e=>update(item.id,{status:e.target.value})}><option>Pending</option><option>In Progress</option><option>Resolved</option></select></div>)}</div></section>{recurring.length>0&&<section className="insight-card"><div className="insight-icon"><ShieldCheck/></div><div><small>{calculateFixRisk(complaints).label.toUpperCase()} FIX RISK · {calculateFixRisk(complaints).score}/100</small><h3>{recurring[0].recommendation}</h3><p>{calculateFixRisk(complaints).reasons.join(' · ')}</p></div><button className="secondary-btn">Review group</button></section>}</div>}

function Metric({label,value,detail,icon:Icon,tone}){return <div className="metric-card"><div className={`metric-icon ${tone||''}`}><Icon size={19}/></div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>}

function StaffPortal({complaints,setComplaints}){const[departmentFilter,setDepartmentFilter]=useState('All');const assigned=complaints.filter(item=>item.assignedTo==='R. Mehta'||item.department==='Plumbing Maintenance');const visible=departmentFilter==='All'?assigned:assigned.filter(item=>item.department===departmentFilter);const update=(id,status)=>setComplaints(items=>items.map(item=>item.id===id?{...item,status}:item));return <div className="portal-content"><div className="content-heading"><div><small>MAINTENANCE QUEUE</small><h2>Assigned to R. Mehta</h2></div><button className="secondary-btn"><ClipboardCheck size={16}/> Maintenance history</button></div><div className="staff-summary"><div><span>Active tasks</span><strong>{assigned.filter(i=>i.status!=='Resolved').length}</strong></div><div><span>Critical</span><strong>{assigned.filter(i=>i.priority==='Critical').length}</strong></div><div><span>Resolved</span><strong>{assigned.filter(i=>i.status==='Resolved').length}</strong></div></div><section className="table-card"><div className="card-heading"><div><h3>My task list</h3><p>Accept, update and resolve assigned work</p></div><select className="department-filter" value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)}><option>All</option><option>Plumbing Maintenance</option><option>Electrical Maintenance</option><option>IT Support</option><option>General Maintenance</option></select></div><div className="task-list">{visible.map(item=><article className="task-card" key={item.id}><div className="task-status-bar"></div><div className="task-main"><div className="task-heading"><div><small>{item.id} · {item.department}</small><h3>{item.title}</h3></div><span className={`priority ${item.priority.toLowerCase()}`}>{item.priority}</span></div><p>{item.description}</p><div className="task-location"><MapPin size={14}/>{item.building}, {item.floor}, Room {item.room}</div></div><div className="task-actions"><button className={item.status==='In Progress'?'active':''} onClick={()=>update(item.id,'In Progress')}>In progress</button><button className="resolve" onClick={()=>update(item.id,'Resolved')}><CheckCircle2 size={15}/> Resolved</button></div></article>)}</div></section></div>}

export default App
