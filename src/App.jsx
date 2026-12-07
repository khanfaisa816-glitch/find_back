import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  Routes, Route, Link, NavLink, Navigate, useNavigate, useParams, useLocation
} from 'react-router-dom'
import {
  ArrowRight, Search, Plus, Package, MapPin, Clock3, ShieldCheck,
  HeartHandshake, Menu, X, LogOut, LayoutDashboard, Bell, UserRound,
  ImagePlus, Filter, ChevronRight, CheckCircle2, AlertCircle, Loader2,
  Trash2, Eye, HandHeart, Inbox, Sparkles, SearchX, Home, Settings,
  ClipboardList, Users, Check, XCircle
} from 'lucide-react'
import { supabase } from './lib/supabaseClient'

const CATEGORIES = ['Electronics', 'Bags', 'Books & Notes', 'ID Cards', 'Keys', 'Clothing', 'Accessories', 'Other']
const BUCKET = 'item-images'
const ProfileContext = createContext(null)

function cx(...classes) { return classes.filter(Boolean).join(' ') }
function formatDate(value) {
  if (!value) return 'Recently'
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
function initials(name = 'FindBack user') {
  return name.split(' ').filter(Boolean).slice(0, 2).map(x => x[0]?.toUpperCase()).join('')
}
function getErrorMessage(error) {
  if (!error) return 'Something went wrong. Please try again.'
  if (error.code === '42501') return 'Permission denied. Check the Supabase RLS policies in the setup guide.'
  if (error.message?.includes('Bucket not found')) return 'The item-images Storage bucket has not been created yet. Run the setup SQL.'
  return error.message || 'Something went wrong. Please try again.'
}

function Toast({ toast, clear }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(clear, 4500)
    return () => clearTimeout(timer)
  }, [toast, clear])
  if (!toast) return null
  return <div className={cx('toast', toast.type === 'error' ? 'toast-error' : 'toast-success')} role={toast.type === 'error' ? 'alert' : 'status'} aria-live={toast.type === 'error' ? 'assertive' : 'polite'}>
    {toast.type === 'error' ? <AlertCircle size={18}/> : <CheckCircle2 size={18}/>}
    <span>{toast.message}</span>
    <button onClick={clear} aria-label="Dismiss"><X size={16}/></button>
  </div>
}

function Spinner({ label = 'Loading...' }) {
  return <div className="spinner-wrap"><Loader2 className="spin" size={24}/><span>{label}</span></div>
}

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const notify = useCallback((message, type = 'success') => setToast({ message, type }), [])
  const clearToast = useCallback(() => setToast(null), [])

  const loadProfile = useCallback(async (user) => {
    if (!user) { setProfile(null); return }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (error) console.error('Profile fetch:', error.message)
    setProfile(data || { id: user.id, full_name: user.user_metadata?.full_name || user.email, email: user.email, is_admin: false })
  }, [])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session)
      await loadProfile(data.session?.user)
      if (alive) setAuthLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) setProfile(null)
      else setTimeout(() => loadProfile(nextSession.user), 0)
      setAuthLoading(false)
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [loadProfile])

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) notify(getErrorMessage(error), 'error')
    else notify('You have signed out.')
  }

  if (authLoading) return <div className="app-loading"><div className="brand-mark">F</div><Spinner label="Getting FindBack ready..."/></div>

  return <>
    <Toast toast={toast} clear={clearToast}/>
    <ProfileContext.Provider value={profile}>
      <Routes>
        <Route path="/" element={<Landing session={session} profile={profile}/>}/>
        <Route path="/login" element={session ? <Navigate to="/dashboard"/> : <AuthPage mode="login" notify={notify}/>}/>
        <Route path="/signup" element={session ? <Navigate to="/dashboard"/> : <AuthPage mode="signup" notify={notify}/>}/>
        <Route path="/browse" element={<BrowsePage session={session} notify={notify}/>}/>
        <Route path="/item/:id" element={<ItemPage session={session} notify={notify}/>}/>
        <Route path="/dashboard" element={<Protected session={session}><Dashboard session={session} profile={profile} notify={notify}/></Protected>}/>
        <Route path="/report" element={<Protected session={session}><ReportPage session={session} notify={notify}/></Protected>}/>
        <Route path="/my-reports" element={<Protected session={session}><MyReports session={session} notify={notify}/></Protected>}/>
        <Route path="/claims" element={<Protected session={session}><ClaimsPage session={session} notify={notify}/></Protected>}/>
        <Route path="/notifications" element={<Protected session={session}><NotificationsPage session={session}/></Protected>}/>
        <Route path="/profile" element={<Protected session={session}><ProfilePage session={session} profile={profile} refreshProfile={loadProfile} notify={notify}/></Protected>}/>
        <Route path="/admin" element={<Protected session={session}><AdminPage session={session} profile={profile} notify={notify}/></Protected>}/>
        <Route path="*" element={<NotFound/>}/>
      </Routes>
    </ProfileContext.Provider>
    {session && <MobileDock/>}
  </>
}

function Protected({ session, children }) {
  const location = useLocation()
  return session ? children : <Navigate to="/login" replace state={{ from: location.pathname }}/>
}

function Brand({ light = false }) {
  return <Link to="/" className={cx('brand', light && 'brand-light')}>
    <span className="brand-mark"><HeartHandshake size={21}/></span>
    <span>find<span className="brand-accent">back</span></span>
  </Link>
}

function PublicNav({ session }) {
  const [open, setOpen] = useState(false)
  return <header className="public-nav">
    <div className="container nav-inner">
      <Brand/>
      <nav className={cx('public-links', open && 'public-links-open')}>
        <a href="/#how-it-works" onClick={() => setOpen(false)}>How it works</a>
        <NavLink to="/browse" onClick={() => setOpen(false)}>Browse items</NavLink>
        {session ? <Link className="btn btn-primary btn-sm" to="/dashboard">Go to dashboard <ArrowRight size={15}/></Link> :
          <><Link to="/login" onClick={() => setOpen(false)}>Log in</Link><Link className="btn btn-primary btn-sm" to="/signup" onClick={() => setOpen(false)}>Get started <ArrowRight size={15}/></Link></>}
      </nav>
      <button className="icon-btn mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}>{open ? <X/> : <Menu/>}</button>
    </div>
  </header>
}

function Landing({ session }) {
  return <div className="landing">
    <PublicNav session={session}/>
    <main>
      <section className="hero">
        <div className="hero-glow glow-one"/><div className="hero-glow glow-two"/>
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot"/> A little help goes a long way</div>
            <h1>Lost something?<br/><span>Let's bring it back.</span></h1>
            <p className="hero-lead">A lost item can turn a good day upside down. FindBack connects people who have lost things with the kind people who find them.</p>
            <div className="hero-actions">
              <Link to={session ? '/report' : '/signup'} className="btn btn-primary btn-lg">Report an item <ArrowRight size={18}/></Link>
              <Link to="/browse" className="btn btn-ghost btn-lg"><Search size={18}/> Browse found items</Link>
            </div>
            <div className="hero-proof"><div className="avatar-stack"><span>A</span><span>M</span><span>S</span><span>+</span></div><span>Built for helpful communities</span><span className="proof-dot">•</span><span><ShieldCheck size={15}/> Community-first</span></div>
          </div>
          <div className="hero-art">
            <div className="art-orbit orbit-a"/><div className="art-orbit orbit-b"/>
            <div className="floating-card card-top"><span className="mini-icon mint"><Check size={16}/></span><div><b>Good news!</b><small>Your item might be here</small></div></div>
            <div className="illustration-card">
              <div className="illustration-top"><span className="live-dot"/> COMMUNITY FINDS</div>
              <div className="illustration-object"><div className="back-shape"/><div className="phone-shape"><div className="phone-camera"/><div className="phone-screen"><HeartHandshake size={30}/><span>find it.<br/>return it.</span></div></div><div className="sparkle s1">✦</div><div className="sparkle s2">✧</div></div>
              <div className="illustration-bottom"><div><b>Found with care.</b><small>Reunited with its owner.</small></div><span className="round-arrow"><ArrowRight size={18}/></span></div>
            </div>
            <div className="floating-card card-bottom"><span className="mini-icon peach"><MapPin size={16}/></span><div><b>Near your campus</b><small>Small actions. Big relief.</small></div></div>
            <div className="art-sticker">✳</div>
          </div>
        </div>
      </section>
      <section className="trust-strip"><div className="container trust-inner"><span><ShieldCheck/> Simple and secure</span><span><Users/> Community powered</span><span><HeartHandshake/> Good deeds, reunited</span></div></section>
      <section className="section section-how" id="how-it-works">
        <div className="container">
          <div className="section-heading"><div className="eyebrow">HOW FINDBACK WORKS</div><h2>Three steps. One less thing to worry about.</h2><p>Whether you lost something or found it, getting started is simple.</p></div>
          <div className="steps-grid">
            <Step number="01" icon={<ClipboardList/>} title="Post a report" text="Share a few details and a photo of the lost or found item."/>
            <Step number="02" icon={<Search/>} title="Find a match" text="Browse community reports and look for items that match."/>
            <Step number="03" icon={<HandHeart/>} title="Make the connection" text="Send a claim and coordinate a safe return with the owner."/>
          </div>
        </div>
      </section>
      <section className="cta-band"><div className="container cta-content"><div><div className="eyebrow eyebrow-light">BE SOMEONE'S GOOD NEWS</div><h2>That lost thing could mean a lot.</h2><p>Help someone get their day back on track.</p></div><Link to={session ? '/report' : '/signup'} className="btn btn-white btn-lg">Join FindBack <ArrowRight size={18}/></Link></div></section>
    </main>
    <Footer/>
  </div>
}

function Step({ number, icon, title, text }) {
  return <div className="step-card"><div className="step-top"><span>{number}</span><div className="step-icon">{icon}</div></div><h3>{title}</h3><p>{text}</p></div>
}
function Footer() {
  return <footer className="footer"><div className="container footer-inner"><Brand/><span>© {new Date().getFullYear()} FindBack. Made for good people.</span><div><Link to="/browse">Browse</Link><Link to="/login">Log in</Link></div></div></footer>
}

function AuthPage({ mode, notify }) {
  const navigate = useNavigate()
  const [isSignup, setIsSignup] = useState(mode === 'signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { data: { full_name: name.trim() } }
        })
        if (error) throw error
        if (data.session) { notify('Your FindBack account is ready!'); navigate('/dashboard') }
        else { notify('Account created. Check your email to confirm, then log in.'); navigate('/login') }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        notify('Welcome back!')
        navigate('/dashboard')
      }
    } catch (error) { notify(getErrorMessage(error), 'error') }
    finally { setBusy(false) }
  }
  return <div className="auth-layout">
    <div className="auth-visual"><Brand light/><div className="auth-visual-content"><div className="eyebrow eyebrow-light">A COMMUNITY THAT CARES</div><h1>Small acts of kindness can bring big things back.</h1><p>Every found item has a story. Help it find its way home.</p><div className="auth-quote"><HeartHandshake/><span>“The right connection can turn a stressful day around.”</span></div></div><div className="auth-visual-footer">FindBack · Lost something? Let's bring it back.</div></div>
    <div className="auth-form-side"><Link className="back-home" to="/"><ArrowRight size={15} className="back-arrow"/> Back to home</Link><div className="auth-form-wrap">
      <div className="auth-mobile-brand"><Brand/></div>
      <div className="eyebrow">{isSignup ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div>
      <h2>{isSignup ? 'Join the good in your community.' : 'Good to see you again.'}</h2>
      <p className="muted">{isSignup ? 'Create an account to report items and help others.' : 'Log in to continue your FindBack journey.'}</p>
      <form onSubmit={submit} className="form-stack">
        {isSignup && <Field label="Full name"><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Alex Morgan" required minLength={2}/></Field>}
        <Field label="Email address"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></Field>
        <Field label="Password"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} autoComplete={isSignup ? 'new-password' : 'current-password'}/></Field>
        <button className="btn btn-primary btn-full btn-lg" disabled={busy}>{busy ? <Loader2 className="spin"/> : null}{isSignup ? 'Create account' : 'Log in'} <ArrowRight size={17}/></button>
      </form>
      <div className="auth-switch">{isSignup ? 'Already have an account?' : "Don't have an account?"} <button onClick={()=>setIsSignup(!isSignup)}>{isSignup ? 'Log in' : 'Create account'}</button></div>
      <p className="auth-legal">By continuing, you agree to use FindBack respectfully and honestly.</p>
    </div></div>
  </div>
}

function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

function DashboardShell({ session, profile, children, title, subtitle, action }) {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const me = profile || useContext(ProfileContext)
  useEffect(() => {
    supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', session.user.id).eq('is_read', false)
      .then(({ count }) => setUnread(count || 0))
  }, [session.user.id])
  const nav = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/browse', label: 'Browse items', icon: Search },
    { to: '/report', label: 'Report an item', icon: Plus },
    { to: '/my-reports', label: 'My reports', icon: Package },
    { to: '/claims', label: 'Claims', icon: HandHeart },
    { to: '/notifications', label: 'Notifications', icon: Bell, count: unread },
  ]
  return <div className="dashboard-layout">
    <aside className={cx('sidebar', open && 'sidebar-open')}>
      <div className="sidebar-brand"><Brand/><button className="icon-btn sidebar-close" onClick={()=>setOpen(false)} aria-label="Close menu"><X/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">{nav.map(item => <NavLink key={item.to} to={item.to} end={item.end} onClick={()=>setOpen(false)} className={({isActive})=>cx('side-link',isActive&&'side-link-active')}><item.icon size={18}/><span>{item.label}</span>{item.count > 0 && <i className="nav-count">{item.count}</i>}</NavLink>)}</nav>
      <div className="sidebar-bottom">
        {me?.is_admin && <NavLink to="/admin" className={({isActive})=>cx('side-link',isActive&&'side-link-active')}><ShieldCheck size={18}/> Admin panel</NavLink>}
        <NavLink to="/profile" className={({isActive})=>cx('side-link',isActive&&'side-link-active')}><Settings size={18}/> Account settings</NavLink>
        <div className="side-user"><div className="user-avatar">{initials(me?.full_name || session.user.email)}</div><div className="user-meta"><b>{me?.full_name || 'FindBack user'}</b><small>{session.user.email}</small></div></div>
      </div>
    </aside>
    {open && <button className="sidebar-scrim" onClick={()=>setOpen(false)} aria-label="Close menu"/>}
    <main className="dashboard-main">
      <header className="dash-topbar"><button className="icon-btn dash-menu" onClick={()=>setOpen(true)} aria-label="Open menu"><Menu/></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><b>{title}</b></div><div className="topbar-actions"><Link className="topbar-icon" to="/notifications" aria-label="Notifications"><Bell size={19}/>{unread>0&&<i/>}</Link><Link to="/profile" className="topbar-profile" aria-label="Account settings"><span className="user-avatar small-avatar">{initials(me?.full_name || session.user.email)}</span></Link></div></header>
      <div className="page-content"><div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>{children}</div>
    </main>
  </div>
}

function Dashboard({ session, profile, notify }) {
  const [items, setItems] = useState([])
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true)
    const [itemRes, claimRes] = await Promise.all([
      supabase.from('items').select('*').eq('user_id', session.user.id).order('created_at',{ascending:false}).limit(5),
      supabase.from('claims').select('id,status').eq('claimant_id',session.user.id)
    ])
    if (itemRes.error) notify(getErrorMessage(itemRes.error),'error')
    setItems(itemRes.data || [])
    setClaims(claimRes.data || [])
    setLoading(false)
  }, [session.user.id, notify])
  useEffect(()=>{load()},[load])
  return <DashboardShell session={session} profile={profile} title="Your dashboard" subtitle={`Welcome back, ${(profile?.full_name || session.user.email || 'there').split(' ')[0]}. Here's what's happening.`} action={<Link to="/report" className="btn btn-primary"><Plus size={17}/> New report</Link>}>
    <div className="welcome-banner"><div><div className="eyebrow eyebrow-light">YOUR COMMUNITY, CONNECTED</div><h2>Every little find matters.</h2><p>Post an item, explore recent finds, and help something make its way home.</p><Link to="/browse" className="banner-link">Explore found items <ArrowRight size={16}/></Link></div><div className="banner-art"><HeartHandshake size={90}/><span>✦</span></div></div>
    <div className="stats-grid"><Stat icon={<Package/>} label="Your reports" value={items.length} tone="blue"/><Stat icon={<HandHeart/>} label="Claims submitted" value={claims.length} tone="green"/><Stat icon={<CheckCircle2/>} label="Items returned" value={items.filter(x=>x.status==='returned').length} tone="orange"/></div>
    <div className="content-panel"><div className="panel-heading"><div><h3>Your recent reports</h3><p>Keep track of the items you've posted.</p></div><Link to="/my-reports" className="text-link">View all <ArrowRight size={15}/></Link></div>
      {loading ? <Spinner/> : items.length ? <div className="report-list">{items.map(item=><ItemRow key={item.id} item={item}/>)}</div> : <EmptyState icon={<Inbox/>} title="No reports yet" text="When you report a lost or found item, it will appear here." action={<Link to="/report" className="btn btn-primary btn-sm"><Plus size={15}/> Create your first report</Link>}/>}
    </div>
  </DashboardShell>
}
function Stat({icon,label,value,tone}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div> }

function BrowsePage({ session, notify }) {
  const [items,setItems] = useState([])
  const [loading,setLoading] = useState(true)
  const [search,setSearch] = useState('')
  const [type,setType] = useState('all')
  const [category,setCategory] = useState('all')
  const [layoutSession,setLayoutSession] = useState(null)
  useEffect(()=>{let active=true; supabase.from('items').select('*').eq('status','active').order('created_at',{ascending:false}).then(({data,error})=>{if(!active)return;if(error)notify(getErrorMessage(error),'error');setItems(data||[]);setLoading(false)});return()=>{active=false}},[notify])
  const filtered = useMemo(()=>items.filter(item=>{
    const text = `${item.title} ${item.description||''} ${item.location||''}`.toLowerCase()
    return (!search || text.includes(search.toLowerCase())) && (type==='all'||item.item_type===type) && (category==='all'||item.category===category)
  }),[items,search,type,category])
  const content = <div className="browse-content">
    <div className="browse-toolbar"><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search items, places, descriptions..."/></div><div className="filter-select"><Filter size={16}/><select value={type} onChange={e=>setType(e.target.value)}><option value="all">All reports</option><option value="lost">Lost items</option><option value="found">Found items</option></select></div><select className="category-select" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
    <div className="results-line"><span>{filtered.length} {filtered.length===1?'item':'items'} found</span><span>Newest first</span></div>
    {loading?<Spinner/>:filtered.length?<div className="item-grid">{filtered.map(item=><ItemCard key={item.id} item={item}/>)}</div>:<EmptyState icon={<SearchX/>} title="No matching items" text="Try another search or change your filters." action={<button className="btn btn-secondary btn-sm" onClick={()=>{setSearch('');setType('all');setCategory('all')}}>Clear filters</button>}/>}
  </div>
  return session ? <DashboardShell session={session} profile={null} title="Browse items" subtitle="Explore lost and found reports from your community.">{content}</DashboardShell> : <><PublicNav/><div className="public-browse"><div className="container"><div className="page-heading"><div><div className="eyebrow">COMMUNITY LISTINGS</div><h1>Find what you're looking for.</h1><p>Browse recent lost and found reports.</p></div><Link to="/signup" className="btn btn-primary"><Plus size={17}/> Report an item</Link></div>{content}</div></div><Footer/></>
}

function ItemCard({item}) {
  return <Link to={`/item/${item.id}`} className="item-card">
    <div className="item-image">{item.image_url ? <img src={item.image_url} alt={item.title} loading="lazy" decoding="async"/> : <div className="image-placeholder"><Package size={35}/><span>No photo added</span></div>}<span className={cx('item-type-pill',item.item_type)}>{item.item_type==='lost'?'Lost item':'Found item'}</span></div>
    <div className="item-card-body"><div className="item-category">{item.category || 'Other'}</div><h3>{item.title}</h3><div className="item-location"><MapPin size={14}/>{item.location || 'Location not specified'}</div><div className="item-card-foot"><span><Clock3 size={13}/>{formatDate(item.created_at)}</span><span className="card-arrow"><ArrowRight size={16}/></span></div></div>
  </Link>
}
function ItemRow({item}) {
  return <Link to={`/item/${item.id}`} className="item-row"><div className="row-thumb">{item.image_url?<img src={item.image_url} alt={item.title} loading="lazy" decoding="async"/>:<Package/>}</div><div className="row-main"><b>{item.title}</b><span>{item.category || 'Other'} · {item.location || 'Location not specified'}</span></div><span className={cx('status-pill',item.status)}>{item.status}</span><ChevronRight size={17}/></Link>
}

function ReportPage({session,notify}) {
  const navigate=useNavigate()
  const [busy,setBusy]=useState(false)
  const [image,setImage]=useState(null)
  const [form,setForm]=useState({title:'',description:'',item_type:'lost',category:'',location:'',date_lost:''})
  const change=e=>setForm({...form,[e.target.name]:e.target.value})
  const submit=async e=>{
    e.preventDefault();setBusy(true)
    try {
      let imageUrl=null
      if(image){
        if(image.size>5*1024*1024) throw new Error('Please choose an image smaller than 5 MB.')
        if(!image.type.startsWith('image/')) throw new Error('Please upload an image file.')
        const ext=image.name.split('.').pop().toLowerCase()
        const path=`${session.user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`
        const {error:uploadError}=await supabase.storage.from(BUCKET).upload(path,image,{upsert:false,contentType:image.type})
        if(uploadError) throw uploadError
        const {data}=supabase.storage.from(BUCKET).getPublicUrl(path)
        imageUrl=data.publicUrl
      }
      const {error}=await supabase.from('items').insert({
        user_id:session.user.id,title:form.title.trim(),description:form.description.trim(),
        item_type:form.item_type,category:form.category,location:form.location.trim(),
        image_url:imageUrl,status:'active'
      })
      if(error) throw error
      notify('Your report has been published.')
      navigate('/my-reports')
    } catch(error){notify(getErrorMessage(error),'error')}
    finally{setBusy(false)}
  }
  return <DashboardShell session={session} profile={null} title="Report an item" subtitle="A few details can help reunite an item with its owner.">
    <div className="form-page-grid"><div className="content-panel report-form-panel"><div className="form-intro"><div className="form-icon"><ClipboardList/></div><div><h3>Item details</h3><p>Be clear and specific. Avoid sharing private or sensitive information.</p></div></div>
      <form className="form-stack" onSubmit={submit}>
        <Field label="What are you reporting?"><div className="type-choice"><button type="button" onClick={()=>setForm({...form,item_type:'lost'})} className={cx(form.item_type==='lost'&&'selected')}><Search size={18}/><span><b>I lost something</b><small>Help me find my item</small></span></button><button type="button" onClick={()=>setForm({...form,item_type:'found'})} className={cx(form.item_type==='found'&&'selected')}><HeartHandshake size={18}/><span><b>I found something</b><small>Help it find its owner</small></span></button></div></Field>
        <Field label="Item name"><input name="title" value={form.title} onChange={change} placeholder="e.g. Black wireless headphones" required maxLength={100}/></Field>
        <div className="two-fields"><Field label="Category"><select name="category" value={form.category} onChange={change} required><option value="">Choose a category</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Location"><input name="location" value={form.location} onChange={change} placeholder="e.g. Main library, Block A" required maxLength={120}/></Field></div>
        <Field label="Description" hint="Mention useful identifying details, but keep sensitive details private."><textarea name="description" value={form.description} onChange={change} placeholder="Describe the item, where it was lost or found, and any helpful details..." rows={5} maxLength={1500}/></Field>
        <Field label="Photo (optional)" hint="JPG, PNG or WEBP · Maximum 5 MB"><label className="upload-box"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setImage(e.target.files?.[0]||null)} hidden/>{image?<><CheckCircle2/><b>{image.name}</b><small>Click to choose a different image</small></>:<><ImagePlus/><b>Add a photo</b><small>A clear photo can make matching easier</small></>}</label></Field>
        <div className="form-actions"><button type="button" className="btn btn-secondary" onClick={()=>navigate('/dashboard')}>Cancel</button><button disabled={busy} className="btn btn-primary">{busy?<Loader2 className="spin"/>:<Plus size={17}/>} Publish report</button></div>
      </form>
    </div><aside className="form-tip"><div className="tip-icon"><ShieldCheck/></div><h3>A quick safety note</h3><p>Keep personal details private. For valuable items, arrange a return in a safe public place and verify ownership before handing anything over.</p><div className="tip-divider"/><b>Good reports include:</b><ul><li>Clear item description</li><li>General location</li><li>Helpful photo, if possible</li></ul></aside></div>
  </DashboardShell>
}

function MyReports({session,notify}) {
  const [items,setItems]=useState([]);const [loading,setLoading]=useState(true)
  const load=useCallback(async()=>{const {data,error}=await supabase.from('items').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false});if(error)notify(getErrorMessage(error),'error');setItems(data||[]);setLoading(false)},[session.user.id,notify])
  useEffect(()=>{load()},[load])
  const remove=async id=>{if(!window.confirm('Delete this report? This cannot be undone.'))return;const {error}=await supabase.from('items').delete().eq('id',id);if(error)notify(getErrorMessage(error),'error');else{notify('Report deleted.');load()}}
  const changeStatus=async(item,status)=>{const {error}=await supabase.from('items').update({status}).eq('id',item.id);if(error)notify(getErrorMessage(error),'error');else{notify('Report updated.');load()}}
  return <DashboardShell session={session} profile={null} title="My reports" subtitle="Manage the items you've shared with the community." action={<Link to="/report" className="btn btn-primary"><Plus size={17}/> New report</Link>}>
    <div className="content-panel">{loading?<Spinner/>:items.length?<div className="report-list">{items.map(item=><div className="manage-row" key={item.id}><ItemRow item={item}/><div className="manage-actions"><select aria-label="Change status" value={item.status} onChange={e=>changeStatus(item,e.target.value)}><option value="active">Active</option><option value="returned">Returned</option><option value="closed">Closed</option></select><button className="icon-btn danger-icon" title="Delete report" aria-label="Delete report" onClick={()=>remove(item.id)}><Trash2 size={17}/></button></div></div>)}</div>:<EmptyState icon={<Package/>} title="Nothing here yet" text="Your reports will appear here once you publish one." action={<Link to="/report" className="btn btn-primary btn-sm">Create a report</Link>}/>}</div>
  </DashboardShell>
}

function ItemPage({session,notify}) {
  const {id}=useParams();const [item,setItem]=useState(null);const [owner,setOwner]=useState(null);const [loading,setLoading]=useState(true);const [message,setMessage]=useState('');const [busy,setBusy]=useState(false)
  useEffect(()=>{let active=true;(async()=>{const {data,error}=await supabase.from('items').select('*').eq('id',id).maybeSingle();if(!active)return;if(error)notify(getErrorMessage(error),'error');setItem(data);if(data){const {data:person}=await supabase.from('profiles').select('full_name').eq('id',data.user_id).maybeSingle();if(active)setOwner(person)}setLoading(false)})();return()=>{active=false}},[id,notify])
  const claim=async e=>{e.preventDefault();if(!session){notify('Please log in to submit a claim.','error');return}setBusy(true);const {error}=await supabase.from('claims').insert({item_id:item.id,claimant_id:session.user.id,message:message.trim()});if(error)notify(getErrorMessage(error),'error');else{notify('Your claim has been sent to the item reporter.');setMessage('')}setBusy(false)}
  if(loading)return <div className="center-page"><Spinner/></div>
  if(!item)return <div className="center-page"><EmptyState icon={<SearchX/>} title="Item not found" text="This report may have been removed." action={<Link to="/browse" className="btn btn-primary">Browse items</Link>}/></div>
  const own=session?.user.id===item.user_id
  return <div className="public-page"><PublicNav session={session}/><div className="container item-detail-wrap"><Link to="/browse" className="back-link">← Back to browse</Link><div className="detail-grid"><div className="detail-photo">{item.image_url?<img src={item.image_url} alt={item.title} decoding="async"/>:<div className="image-placeholder"><Package size={55}/><span>No photo available</span></div>}</div><div className="detail-info"><span className={cx('item-type-pill inline-pill',item.item_type)}>{item.item_type==='lost'?'Lost item':'Found item'}</span><div className="item-category">{item.category||'Other'}</div><h1>{item.title}</h1><div className="detail-meta"><span><MapPin size={16}/>{item.location||'Location not specified'}</span><span><Clock3 size={16}/>{formatDate(item.created_at)}</span></div><div className="detail-description"><h3>About this item</h3><p>{item.description||'No additional description was provided.'}</p></div><div className="reporter-card"><div className="user-avatar">{initials(owner?.full_name)}</div><div><b>Reported by {own?'you':owner?.full_name||'Community member'}</b><small>FindBack community member</small></div><ShieldCheck size={19}/></div>
    {own?<div className="notice-box"><CheckCircle2/> This is your report. You can manage it from <Link to="/my-reports">My reports</Link>.</div>:item.status!=='active'?<div className="notice-box">This report is currently {item.status}.</div>:session?<form onSubmit={claim} className="claim-box"><h3>{item.item_type==='found'?'Is this yours?':'Have you found this item?'}</h3><p>Send a message to the person who posted this report. Do not include passwords or private information.</p><textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Explain why you think this item belongs to you..." rows={4} required maxLength={1000}/><button className="btn btn-primary btn-full" disabled={busy||!message.trim()}>{busy?<Loader2 className="spin"/>:<HandHeart size={17}/>} Send claim</button></form>:<div className="notice-box">Please <Link to="/login">log in</Link> to contact the reporter.</div>}
  </div></div></div><Footer/></div>
}

function ClaimsPage({session,notify}) {
  const [claims,setClaims]=useState([]);const [loading,setLoading]=useState(true)
  const load=useCallback(async()=>{const {data,error}=await supabase.from('claims').select('*, items(id,title,item_type,user_id,location)').order('created_at',{ascending:false});if(error)notify(getErrorMessage(error),'error');setClaims(data||[]);setLoading(false)},[notify])
  useEffect(()=>{load()},[load])
  const update=async(claim,status)=>{const {error}=await supabase.from('claims').update({status}).eq('id',claim.id);if(error)notify(getErrorMessage(error),'error');else{notify(`Claim ${status}.`);load()}}
  return <DashboardShell session={session} profile={null} title="Claims" subtitle="Track claims you've submitted and requests on your found items.">
    <div className="content-panel">{loading?<Spinner/>:claims.length?<div className="claim-list">{claims.map(claim=><div className="claim-row" key={claim.id}><div className="claim-symbol"><HandHeart/></div><div className="claim-content"><b>{claim.items?.title||'Item report'}</b><p>{claim.message||'No message provided.'}</p><small>{formatDate(claim.created_at)} · {claim.items?.item_type==='found'?'Found item':'Lost item'}</small></div><span className={`status-pill ${claim.status}`}>{claim.status}</span>{claim.items?.user_id===session.user.id&&claim.status==='pending'&&<div className="claim-actions"><button className="icon-btn approve" title="Approve claim" aria-label="Approve claim" onClick={()=>update(claim,'approved')}><Check/></button><button className="icon-btn reject" title="Reject claim" aria-label="Reject claim" onClick={()=>update(claim,'rejected')}><X/></button></div>}</div>)}</div>:<EmptyState icon={<HandHeart/>} title="No claims yet" text="Claims you send or receive will appear here." action={<Link to="/browse" className="btn btn-secondary btn-sm">Browse items</Link>}/>}</div>
  </DashboardShell>
}

function NotificationsPage({session}) {
  const [rows,setRows]=useState([]);const [loading,setLoading]=useState(true)
  const load=useCallback(async()=>{const {data}=await supabase.from('notifications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false});setRows(data||[]);setLoading(false)},[session.user.id])
  useEffect(()=>{load()},[load])
  const mark=async id=>{await supabase.from('notifications').update({is_read:true}).eq('id',id);load()}
  const markAll=async()=>{await supabase.from('notifications').update({is_read:true}).eq('user_id',session.user.id);load()}
  return <DashboardShell session={session} profile={null} title="Notifications" subtitle="Updates about your reports and claims." action={<button className="btn btn-secondary btn-sm" onClick={markAll}>Mark all as read</button>}>
    <div className="content-panel">{loading?<Spinner/>:rows.length?<div className="notification-list">{rows.map(n=><div className={cx('notification-row',!n.is_read&&'unread')} key={n.id}><span className="notification-icon"><Bell size={18}/></span><div><b>{n.title}</b><p>{n.message}</p><small>{formatDate(n.created_at)}</small></div>{!n.is_read&&<button className="text-link" onClick={()=>mark(n.id)}>Mark read</button>}</div>)}</div>:<EmptyState icon={<Bell/>} title="You're all caught up" text="When there's an update, you'll see it here."/>}</div>
  </DashboardShell>
}

function ProfilePage({session,profile,refreshProfile,notify}) {
  const [name,setName]=useState(profile?.full_name||'');const [busy,setBusy]=useState(false)
  useEffect(()=>setName(profile?.full_name||''),[profile])
  const save=async e=>{e.preventDefault();setBusy(true);const {error}=await supabase.from('profiles').upsert({id:session.user.id,full_name:name.trim(),email:session.user.email});if(error)notify(getErrorMessage(error),'error');else{await refreshProfile(session.user);notify('Profile updated.')}setBusy(false)}
  const logout=async()=>{const {error}=await supabase.auth.signOut();if(error)notify(getErrorMessage(error),'error')}
  return <DashboardShell session={session} profile={profile} title="Account settings" subtitle="Keep your account information up to date.">
    <div className="content-panel profile-panel"><div className="profile-heading"><div className="profile-avatar">{initials(name||session.user.email)}</div><div><h3>{name||'Your profile'}</h3><p>{session.user.email}</p></div></div><form onSubmit={save} className="form-stack profile-form"><Field label="Full name"><input value={name} onChange={e=>setName(e.target.value)} required minLength={2}/></Field><Field label="Email address"><input value={session.user.email} disabled/></Field><button className="btn btn-primary" disabled={busy||!name.trim()}>{busy?<Loader2 className="spin"/>:<Check size={17}/>} Save changes</button></form><div className="danger-zone"><div><b>Sign out of FindBack</b><p>You'll need to log in again to access your dashboard.</p></div><button className="btn btn-secondary" onClick={logout}><LogOut size={16}/> Log out</button></div></div>
  </DashboardShell>
}

function AdminPage({session,profile,notify}) {
  const [items,setItems]=useState([]);const [loading,setLoading]=useState(true)
  const load=useCallback(async()=>{const {data,error}=await supabase.from('items').select('*').order('created_at',{ascending:false});if(error)notify(getErrorMessage(error),'error');setItems(data||[]);setLoading(false)},[notify])
  useEffect(()=>{load()},[load])
  if(!profile?.is_admin)return <DashboardShell session={session} profile={profile} title="Admin access" subtitle="This area is for authorised moderators."><div className="content-panel"><EmptyState icon={<ShieldCheck/>} title="Admin access required" text="Your account does not currently have administrator permissions."/></div></DashboardShell>
  const update=async(item,status)=>{const {error}=await supabase.from('items').update({status}).eq('id',item.id);if(error)notify(getErrorMessage(error),'error');else{notify('Listing updated.');load()}}
  return <DashboardShell session={session} profile={profile} title="Admin moderation" subtitle="Review community listings and moderate reports.">
    <div className="stats-grid"><Stat icon={<Package/>} label="Total reports" value={items.length} tone="blue"/><Stat icon={<CheckCircle2/>} label="Active reports" value={items.filter(i=>i.status==='active').length} tone="green"/><Stat icon={<Eye/>} label="Closed / returned" value={items.filter(i=>i.status!=='active').length} tone="orange"/></div>
    <div className="content-panel"><div className="panel-heading"><div><h3>All community reports</h3><p>Update listing status when moderation is needed.</p></div></div>{loading?<Spinner/>:items.length?<div className="report-list">{items.map(item=><div className="manage-row" key={item.id}><ItemRow item={item}/><div className="manage-actions"><select value={item.status} onChange={e=>update(item,e.target.value)}><option value="active">Active</option><option value="returned">Returned</option><option value="closed">Closed</option></select></div></div>)}</div>:<EmptyState icon={<Inbox/>} title="No reports" text="Community listings will appear here."/ >}</div>
  </DashboardShell>
}

function EmptyState({icon,title,text,action}) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p>{action}</div>
}
function NotFound() { return <div className="center-page"><EmptyState icon={<SearchX/>} title="Page not found" text="The page you're looking for doesn't exist." action={<Link to="/" className="btn btn-primary">Back to home</Link>}/></div> }
function MobileDock() {
  const links = [
    { to: '/dashboard', icon: Home, label: 'Dashboard', end: true },
    { to: '/browse', icon: Search, label: 'Browse' },
    { to: '/report', icon: Plus, label: 'Report an item' },
    { to: '/claims', icon: HandHeart, label: 'Claims' },
    { to: '/profile', icon: UserRound, label: 'Profile' },
  ]
  return <nav className="mobile-dock" aria-label="Primary navigation">{links.map(l => <NavLink key={l.to} to={l.to} end={l.end} aria-label={l.label} title={l.label}><l.icon/></NavLink>)}</nav>
}

export default App
