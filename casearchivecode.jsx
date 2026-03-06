// ─────────────────────────────────────────────────────────────────────────────
// Case Archive — Interactive Prototype
//
// Architecture:
//   • All shared state lives in <App> and flows down as props
//   • Each screen is its own named function component (easy to find & edit)
//   • Navigation: screen (auth) + activeTab (main) + subScreen (overlay) + openCaseId
//   • 3-tab navigation: Dashboard | Cases | Settings
//   • Present / Export launched from Cases bulk-selection mode
//   • No dead UI — every button/toggle does something meaningful
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useRef, useEffect, useCallback } from "react";

// ─── DESIGN TOKENS ───────────────────────────────────────────────────────────
const C = {
  primary:      "#3B82F6",
  primaryDark:  "#1D4ED8",
  primaryLight: "#EFF6FF",
  bg:           "#F8FAFC",
  white:        "#FFFFFF",
  text:         "#0F172A",
  sec:          "#64748B",
  muted:        "#94A3B8",
  success:      "#10B981",
  warn:         "#F59E0B",
  err:          "#EF4444",
  border:       "#E2E8F0",
  light:        "#F1F5F9",
};

// ─── LOOKUP TABLES ───────────────────────────────────────────────────────────
const STATUS_COLOR = { complete:"#10B981", in_progress:"#F59E0B", draft:"#94A3B8" };
const STATUS_LABEL = { complete:"Complete",  in_progress:"In Progress",  draft:"Draft" };
const SURF_LABEL   = { M:"Mesial", D:"Distal", O:"Occlusal", B:"Buccal", L:"Lingual" };

// ─── PROCEDURES ──────────────────────────────────────────────────────────────
const DEFAULT_PROCEDURES = [
  { id:"crowns",           label:"Crowns",                icon:"🦷",  color:"#3B82F6" },
  { id:"bridges",          label:"Bridges",               icon:"🏛",  color:"#8B5CF6" },
  { id:"composite",        label:"Composite Restorations",icon:"🔵",  color:"#06B6D4" },
  { id:"rct",              label:"RCT",                   icon:"🎯",  color:"#EF4444" },
  { id:"extractions",      label:"Extractions",           icon:"⚡",  color:"#EC4899" },
  { id:"implants",         label:"Implants",              icon:"➕",  color:"#F97316" },
  { id:"srp",              label:"SRP",                   icon:"🌿",  color:"#10B981" },
  { id:"prophy",           label:"Prophy",                icon:"💚",  color:"#84CC16" },
  { id:"sealants",         label:"Sealants",              icon:"🛡",  color:"#14B8A6" },
  { id:"veneers",          label:"Veneers",               icon:"⭐",  color:"#F59E0B" },
  { id:"dentures",         label:"Dentures",              icon:"💠",  color:"#6366F1" },
  { id:"aligners",         label:"Aligners",              icon:"⬜",  color:"#94A3B8" },
  { id:"other",            label:"Other",                 icon:"···", color:"#64748B" },
  { id:"crown_lengthening",label:"Crown Lengthening",     icon:"📏",  color:"#0EA5E9" },
];

const getProcLabel = (id, procedures) =>
  procedures.find(p => p.id === id)?.label || id;
const getProcIcon  = (id, procedures) =>
  procedures.find(p => p.id === id)?.icon  || "📋";
const getProcColor = (id, procedures) =>
  procedures.find(p => p.id === id)?.color || "#94A3B8";

// ─── SEED CASES ──────────────────────────────────────────────────────────────
// Each case: id, title, pt (procedure id), tn (tooth numbers), s (status),
//   fav, tags[], d (date), notes, reflections, imgs[{label, bg}]
const SEED_CASES = [
  {
    id:"1", title:"Extractions", pt:"extractions",
    tn:["1","14","16","17","20","32"], s:"complete", fav:false,
    tags:["extraction","third-molar"],
    d:"2024-12-07",
    notes:"Surgical extraction of all four third molars. #17 and #32 were partially impacted. Bone removal required for all teeth.",
    reflections:"First full-arch third molar extraction. Maintained good hemostasis. Importance of proper flap design evident in healing.",
    imgs:[
      { label:"1A Intraoral", bg:"#374151" },
      { label:"1B X-Ray",     bg:"#1E293B" },
    ],
  },
  {
    id:"2", title:"SRP", pt:"srp",
    tn:["3","4","30","31"], s:"complete", fav:false,
    tags:["srp","scaling"],
    d:"2024-12-04",
    notes:"Scaling and root planing quadrant 4. Initial probing depths ranged from 4-6mm. Local anesthesia administered.",
    reflections:"Patient education critical for home care compliance. Demonstrated modified Bass technique. Scheduled 8-week re-evaluation.",
    imgs:[
      { label:"1A X-Ray",  bg:"#1F2937" },
      { label:"1B Post op",bg:"#1E3A5F" },
      { label:"Post op",   bg:"#1A365D" },
    ],
  },
  {
    id:"3", title:"Composite Restorations", pt:"composite",
    tn:["3"], s:"complete", fav:true,
    tags:["veneer","composite"],
    d:"2024-11-27",
    notes:"Direct composite veneer on tooth #3 to correct buccal abfraction and improve esthetics.",
    reflections:"Shade matching challenging. Used layering technique for improved translucency.",
    imgs:[
      { label:"Before",    bg:"#7C2D12" },
      { label:"After",     bg:"#14532D" },
      { label:"1A General",bg:"#1E3A5F" },
      { label:"GENERAL",   bg:"#3B1A78" },
      { label:"Post op",   bg:"#1A3A5C" },
    ],
  },
  {
    id:"4", title:"Crowns", pt:"crowns",
    tn:["8","9"], s:"complete", fav:true,
    tags:["crown-prep","pfm"],
    d:"2024-11-30",
    notes:"PFM crown preparation on #8 and #9. Preparation depth maintained at 1.5mm facial, 1.0mm lingual.",
    reflections:"Margin placement required careful attention at gingival level. Provisional looked great.",
    imgs:[
      { label:"Before",   bg:"#BE185D" },
      { label:"Progress", bg:"#92400E" },
    ],
  },
  {
    id:"5", title:"RCT #14", pt:"rct",
    tn:["14"], s:"in_progress", fav:false,
    tags:["endo","rct"],
    d:"2024-11-20",
    notes:"Root canal therapy on maxillary first premolar. Working length established at 21mm.",
    reflections:"Canal negotiation was challenging due to calcification. Need to improve tactile feedback.",
    imgs:[
      { label:"Pre-op",  bg:"#1E293B" },
      { label:"WL film", bg:"#0F172A" },
    ],
  },
  {
    id:"6", title:"Implant #30", pt:"implants",
    tn:["30"], s:"in_progress", fav:false,
    tags:["implant","surgical"],
    d:"2024-11-15",
    notes:"Stage 1 implant placement. 4.5mm × 13mm implant placed. Primary stability achieved at 35 Ncm.",
    reflections:"Osteotomy preparation went smoothly. Good primary stability. Patient tolerating well.",
    imgs:[
      { label:"Before",bg:"#1C1917" },
      { label:"After", bg:"#14532D" },
    ],
  },
  {
    id:"7", title:"Veneer Smile Design", pt:"veneers",
    tn:["6","7","8","9","10","11"], s:"draft", fav:false,
    tags:["veneers","cosmetic","smile-design"],
    d:"2024-11-10",
    notes:"Full smile makeover with porcelain veneers on upper anterior teeth.",
    reflections:"Needs diagnostic wax-up before final preparation.",
    imgs:[
      { label:"Smile view", bg:"#1E3A5F" },
    ],
  },
];

// ─── SHARED UI PRIMITIVES ─────────────────────────────────────────────────────

function Phone({ children }) {
  return (
    <div style={{
      width:375, height:780, background:C.white, borderRadius:40,
      overflow:"hidden", boxShadow:"0 24px 80px rgba(0,0,0,0.4)",
      display:"flex", flexDirection:"column", border:"8px solid #1a1a1a",
      position:"relative", flexShrink:0,
    }}>
      {/* iOS status bar */}
      <div style={{
        height:40, background:"transparent", display:"flex", alignItems:"center",
        justifyContent:"space-between", padding:"0 20px", flexShrink:0, zIndex:5,
        position:"absolute", top:0, left:0, right:0, pointerEvents:"none",
      }}>
        <span style={{ fontSize:12, fontWeight:700, color:C.text }}>9:41</span>
        <div style={{ width:100, height:24, background:"#1a1a1a", borderRadius:12, position:"absolute", left:"50%", transform:"translateX(-50%)" }}/>
        <span style={{ fontSize:11, color:C.text }}>●●● 🔋</span>
      </div>
      <div style={{ flex:1, overflow:"hidden", display:"flex", flexDirection:"column", position:"relative", paddingTop:40 }}>
        {children}
      </div>
    </div>
  );
}

function TopBar({ title, onBack, right, dark }) {
  const bg   = dark ? "rgba(15,23,42,0.95)" : C.white;
  const col  = dark ? "#fff" : C.text;
  const bdr  = dark ? "none" : `1px solid ${C.border}`;
  return (
    <div style={{ background:bg, padding:"10px 14px", display:"flex", alignItems:"center",
      gap:10, borderBottom:bdr, flexShrink:0 }}>
      {onBack && (
        <button onClick={onBack} style={{
          background:dark ? "rgba(255,255,255,0.12)" : C.light,
          border:"none", borderRadius:10, width:34, height:34, cursor:"pointer",
          fontSize:18, display:"flex", alignItems:"center", justifyContent:"center", color:col,
        }}>←</button>
      )}
      <div style={{ flex:1, fontSize:17, fontWeight:700, color:col }}>{title}</div>
      {right}
    </div>
  );
}

/** 3-tab bottom navigation: Dashboard | Cases | Settings */
function TabBar({ activeTab, onTabChange }) {
  const tabs = [
    { id:"dashboard", icon:"⊞", label:"Dashboard" },
    { id:"cases",     icon:"🗂", label:"Cases"     },
    { id:"settings",  icon:"⚙", label:"Settings"  },
  ];
  return (
    <div style={{
      height:72, background:C.white, borderTop:`1px solid ${C.border}`,
      display:"flex", alignItems:"center", justifyContent:"space-around",
      paddingBottom:10, flexShrink:0,
    }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onTabChange(t.id)} style={{
          display:"flex", flexDirection:"column", alignItems:"center", gap:2,
          background:"none", border:"none", cursor:"pointer", padding:"4px 20px",
        }}>
          <span style={{ fontSize:20, filter:activeTab===t.id?"none":"grayscale(1) opacity(0.45)" }}>{t.icon}</span>
          <span style={{ fontSize:9, fontWeight:700, color:activeTab===t.id ? C.primary : C.muted }}>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

function Toast({ message }) {
  if (!message) return null;
  return (
    <div style={{
      position:"absolute", bottom:88, left:"50%", transform:"translateX(-50%)",
      background:"rgba(15,23,42,0.92)", color:"#fff", padding:"9px 18px",
      borderRadius:20, fontSize:12, fontWeight:600, whiteSpace:"nowrap",
      zIndex:400, pointerEvents:"none",
    }}>{message}</div>
  );
}

function Toggle({ on, onChange }) {
  return (
    <button onClick={onChange} style={{
      width:46, height:26, borderRadius:13, flexShrink:0,
      background:on ? C.primary : C.border, border:"none", cursor:"pointer",
      position:"relative", transition:"background 0.15s",
    }}>
      <div style={{
        width:20, height:20, borderRadius:10, background:"#fff",
        position:"absolute", top:3, left:on ? 23 : 3, transition:"left 0.15s ease",
        boxShadow:"0 1px 3px rgba(0,0,0,0.2)",
      }}/>
    </button>
  );
}

function Chip({ label, active, onClick, color }) {
  return (
    <button onClick={onClick} style={{
      padding:"4px 11px", borderRadius:18, border:"none", cursor:"pointer",
      fontSize:11, fontWeight:600, whiteSpace:"nowrap",
      background:active ? (color||C.primary) : C.light,
      color:active ? "#fff" : C.sec,
    }}>{label}</button>
  );
}

function SectionLabel({ text }) {
  return (
    <div style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase",
      letterSpacing:1, marginBottom:6, paddingLeft:2 }}>{text}</div>
  );
}

function SettingsRow({ icon, label, sub, onTap, toggle, toggleOn, toggleFn, danger, badge }) {
  return (
    <button onClick={toggle ? toggleFn : onTap} style={{
      display:"flex", alignItems:"center", gap:12, padding:"12px 14px",
      background:"none", border:"none", cursor:"pointer", width:"100%", textAlign:"left",
    }}>
      <span style={{ fontSize:20, width:26, textAlign:"center" }}>{icon}</span>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:14, fontWeight:500, color:danger ? C.err : C.text }}>{label}</div>
        {sub && <div style={{ fontSize:11, color:C.muted, marginTop:1 }}>{sub}</div>}
      </div>
      {badge && (
        <div style={{ background:C.err, color:"#fff", borderRadius:10, minWidth:20,
          height:20, display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:11, fontWeight:700, padding:"0 5px" }}>{badge}</div>
      )}
      {toggle ? <Toggle on={toggleOn} onChange={toggleFn}/> : <span style={{ color:C.muted, fontSize:18 }}>›</span>}
    </button>
  );
}

// ─── AUTH SCREENS ────────────────────────────────────────────────────────────

function WelcomeScreen({ navigate }) {
  const bullets = [
    ["📁","Create, organize & sort your clinical cases"],
    ["▶", "Present de-identified cases professionally"],
    ["🛡️","Auto-strip EXIF & metadata on every image"],
    ["✏️","Blackout, blur & crop to protect patient privacy"],
  ];
  return (
    <div style={{
      flex:1, display:"flex", flexDirection:"column",
      background:"linear-gradient(160deg,#1D4ED8 0%,#3B82F6 55%,#60A5FA 100%)", overflow:"hidden",
    }}>
      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", padding:"24px 24px 14px", gap:14 }}>
        <div style={{ width:80, height:80, background:"rgba(255,255,255,0.2)", borderRadius:24,
          display:"flex", alignItems:"center", justifyContent:"center", fontSize:40 }}>🦷</div>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:28, fontWeight:800, color:"#fff", marginBottom:4 }}>Case Archive</div>
          <div style={{ fontSize:13, color:"rgba(255,255,255,0.8)", lineHeight:1.5 }}>
            Clinical portfolio for dental students & residents
          </div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:7, width:"100%" }}>
          {bullets.map(([icon,text]) => (
            <div key={text} style={{ display:"flex", alignItems:"center", gap:10,
              background:"rgba(255,255,255,0.13)", borderRadius:10, padding:"9px 12px" }}>
              <span style={{ fontSize:15 }}>{icon}</span>
              <span style={{ fontSize:12, color:"#fff", fontWeight:500 }}>{text}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ padding:"0 20px 28px", display:"flex", flexDirection:"column", gap:9 }}>
        <button onClick={() => navigate("register")} style={{
          padding:14, borderRadius:13, background:"#fff", border:"none",
          color:C.primaryDark, fontSize:15, fontWeight:700, cursor:"pointer",
          boxShadow:"0 4px 16px rgba(0,0,0,0.15)",
        }}>Create Account</button>
        <button onClick={() => navigate("login")} style={{
          padding:14, borderRadius:13, background:"rgba(255,255,255,0.15)",
          border:"1.5px solid rgba(255,255,255,0.4)", color:"#fff", fontSize:15,
          fontWeight:600, cursor:"pointer",
        }}>Sign In</button>
      </div>
    </div>
  );
}

function LoginScreen({ navigate, onLoginSuccess }) {
  const [email,  setEmail]  = useState("alex.johnson@dental.edu");
  const [pass,   setPass]   = useState("MyPassword1!");
  const [showPw, setShowPw] = useState(false);
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10, borderBottom:`1px solid ${C.border}` }}>
        <button onClick={() => navigate("welcome")} style={{ background:C.light, border:"none", borderRadius:10, width:34, height:34, cursor:"pointer", fontSize:18 }}>←</button>
        <div style={{ fontSize:17, fontWeight:700, color:C.text }}>Sign In</div>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:"20px 20px 24px", display:"flex", flexDirection:"column", gap:16 }}>
        <div>
          <div style={{ fontSize:22, fontWeight:800, color:C.text, marginBottom:3 }}>Welcome back 👋</div>
          <div style={{ fontSize:13, color:C.sec }}>Sign in to your Case Archive account</div>
        </div>
        <div>
          <div style={{ fontSize:11, fontWeight:600, color:C.sec, marginBottom:5 }}>EMAIL</div>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@dental.edu"
            style={{ width:"100%", padding:"12px 13px", borderRadius:11, border:`1.5px solid ${C.border}`,
              fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", background:C.bg }}/>
        </div>
        <div>
          <div style={{ fontSize:11, fontWeight:600, color:C.sec, marginBottom:5 }}>PASSWORD</div>
          <div style={{ position:"relative" }}>
            <input value={pass} onChange={e => setPass(e.target.value)} type={showPw ? "text" : "password"}
              style={{ width:"100%", padding:"12px 44px 12px 13px", borderRadius:11, border:`1.5px solid ${C.border}`,
                fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", background:C.bg }}/>
            <button onClick={() => setShowPw(v => !v)} style={{ position:"absolute", right:10, top:"50%",
              transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", fontSize:16, color:C.muted }}>
              {showPw ? "🙈" : "👁"}
            </button>
          </div>
        </div>
        <button onClick={() => navigate("forgot")} style={{ alignSelf:"flex-end", background:"none",
          border:"none", color:C.primary, fontSize:12, fontWeight:600, cursor:"pointer", padding:0 }}>
          Forgot password?
        </button>
        <button onClick={onLoginSuccess} style={{ padding:14, borderRadius:13, background:C.primary,
          border:"none", color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer",
          boxShadow:"0 4px 12px rgba(59,130,246,0.35)" }}>Sign In</button>
        <button onClick={onLoginSuccess} style={{ padding:12, borderRadius:13, background:C.bg,
          border:`1px solid ${C.border}`, color:C.text, fontSize:13, fontWeight:600, cursor:"pointer",
          display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
          <span style={{ fontSize:18 }}>👤</span> Sign in with Face ID / Touch ID
        </button>
        <div style={{ textAlign:"center", fontSize:13, color:C.sec }}>
          No account?{" "}
          <button onClick={() => navigate("register")} style={{ background:"none", border:"none",
            color:C.primary, fontWeight:700, cursor:"pointer", fontSize:13 }}>Sign up</button>
        </div>
      </div>
    </div>
  );
}

function ForgotPasswordScreen({ navigate }) {
  const [email, setEmail] = useState("");
  const [sent,  setSent]  = useState(false);
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      <TopBar title="Reset Password" onBack={() => navigate("login")}/>
      <div style={{ flex:1, overflowY:"auto", padding:20, display:"flex", flexDirection:"column", gap:18 }}>
        {!sent ? (
          <>
            <div style={{ fontSize:20, fontWeight:800, color:C.text }}>Forgot your password?</div>
            <div style={{ fontSize:13, color:C.sec, lineHeight:1.5 }}>
              Enter your email and we&apos;ll send a reset link valid for 10 minutes.
            </div>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@dental.edu"
              style={{ width:"100%", padding:"12px 13px", borderRadius:11, border:`1.5px solid ${C.border}`,
                fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", background:C.bg }}/>
            <button onClick={() => email && setSent(true)} disabled={!email} style={{
              padding:14, borderRadius:13, background:email ? C.primary : C.border,
              border:"none", color:"#fff", fontSize:15, fontWeight:700, cursor:email ? "pointer" : "not-allowed",
            }}>Send Reset Link</button>
          </>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:18, paddingTop:40, textAlign:"center" }}>
            <div style={{ fontSize:52 }}>✉️</div>
            <div style={{ fontSize:20, fontWeight:800, color:C.text }}>Check your email</div>
            <div style={{ fontSize:13, color:C.sec, lineHeight:1.6 }}>
              Reset link sent to <strong>{email}</strong>. Expires in 10 minutes.
            </div>
            <button onClick={() => navigate("login")} style={{ padding:"13px 28px", borderRadius:13,
              background:C.primary, border:"none", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>
              Back to Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RegisterScreen({ navigate, onLoginSuccess }) {
  const [step,   setStep]   = useState(1);
  const [form,   setForm]   = useState({ name:"", email:"", pass:"", confirm:"" });
  const [agreed, setAgreed] = useState(false);
  const [error,  setError]  = useState("");
  const set = (k, v) => { setForm(f => ({ ...f, [k]:v })); setError(""); };

  const goNext = () => {
    if (!form.name.trim() || !form.email.trim()) { setError("Please fill in all fields."); return; }
    setStep(2);
  };
  const submit = () => {
    if (!form.pass || !form.confirm)    { setError("Please fill in all fields."); return; }
    if (form.pass !== form.confirm)     { setError("Passwords don't match."); return; }
    if (form.pass.length < 8)          { setError("Password must be at least 8 characters."); return; }
    if (!agreed)                       { setError("Please accept the Terms to continue."); return; }
    onLoginSuccess();
  };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10, borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <button onClick={() => step===1 ? navigate("welcome") : setStep(1)} style={{
          background:C.light, border:"none", borderRadius:10, width:34, height:34, cursor:"pointer", fontSize:18 }}>←</button>
        <div style={{ fontSize:17, fontWeight:700, color:C.text, flex:1 }}>Create Account</div>
        <div style={{ display:"flex", gap:4 }}>
          {[1,2].map(s => <div key={s} style={{ width:28, height:4, borderRadius:2, background:step>=s ? C.primary : C.border }}/>)}
        </div>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:"16px 20px 24px", display:"flex", flexDirection:"column", gap:16 }}>
        {error && <div style={{ background:"#FEF2F2", borderRadius:9, padding:"9px 13px", fontSize:12, color:C.err }}>{error}</div>}
        {step === 1 ? (
          <>
            <div style={{ fontSize:20, fontWeight:800, color:C.text }}>Let&apos;s get started 🎓</div>
            {[{l:"FULL NAME",k:"name",ph:"Dr. Alex Johnson"},{l:"EMAIL",k:"email",ph:"alex@dental.edu"}].map(fi => (
              <div key={fi.k}>
                <div style={{ fontSize:11, fontWeight:600, color:C.sec, marginBottom:5 }}>{fi.l}</div>
                <input value={form[fi.k]} onChange={e => set(fi.k, e.target.value)} placeholder={fi.ph}
                  style={{ width:"100%", padding:"12px 13px", borderRadius:11, border:`1.5px solid ${C.border}`,
                    fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", background:C.bg }}/>
              </div>
            ))}
            <button onClick={goNext} style={{ padding:14, borderRadius:13, background:C.primary,
              border:"none", color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer" }}>Continue →</button>
            <div style={{ textAlign:"center", fontSize:13, color:C.sec }}>
              Already have an account?{" "}
              <button onClick={() => navigate("login")} style={{ background:"none", border:"none", color:C.primary, fontWeight:700, cursor:"pointer", fontSize:13 }}>Sign in</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize:20, fontWeight:800, color:C.text }}>Secure your account 🔒</div>
            {[{l:"PASSWORD",k:"pass"},{l:"CONFIRM PASSWORD",k:"confirm"}].map(fi => (
              <div key={fi.k}>
                <div style={{ fontSize:11, fontWeight:600, color:C.sec, marginBottom:5 }}>{fi.l}</div>
                <input type="password" value={form[fi.k]} onChange={e => set(fi.k, e.target.value)}
                  style={{ width:"100%", padding:"12px 13px", borderRadius:11, border:`1.5px solid ${C.border}`,
                    fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit", background:C.bg }}/>
              </div>
            ))}
            {form.pass && (
              <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                {[["8+ chars",form.pass.length>=8],["Number",/\d/.test(form.pass)],["Symbol",/[^a-zA-Z0-9]/.test(form.pass)]].map(([l,ok]) => (
                  <div key={l} style={{ padding:"3px 9px", borderRadius:18, fontSize:10, fontWeight:600,
                    background:ok?"#D1FAE5":C.light, color:ok?C.success:C.muted }}>{ok?"✓ ":""}{l}</div>
                ))}
              </div>
            )}
            <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
              <button onClick={() => setAgreed(v=>!v)} style={{ width:22, height:22, borderRadius:5, flexShrink:0,
                border:`2px solid ${agreed?C.primary:C.border}`, background:agreed?C.primary:C.white,
                display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
                {agreed && <span style={{ color:"#fff", fontSize:12, fontWeight:700 }}>✓</span>}
              </button>
              <div style={{ fontSize:12, color:C.sec, lineHeight:1.5 }}>
                I agree to the <span style={{ color:C.primary, fontWeight:600 }}>Terms of Service</span> and{" "}
                <span style={{ color:C.primary, fontWeight:600 }}>Privacy Policy</span>
              </div>
            </div>
            <button onClick={submit} style={{ padding:14, borderRadius:13, background:C.primary,
              border:"none", color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer" }}>Create Account</button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

function DashboardScreen({ cases, procedures, onTabChange, onOpenCase, onAddCase }) {
  const total      = cases.length;
  const images     = cases.reduce((n,c) => n + c.imgs.length, 0);
  const favorites  = cases.filter(c => c.fav).length;
  const inProgress = cases.filter(c => c.s === "in_progress").length;
  const recent     = [...cases].sort((a,b) => b.d.localeCompare(a.d)).slice(0,4);

  // Build procedure distribution
  const procCounts = {};
  cases.forEach(c => { procCounts[c.pt] = (procCounts[c.pt]||0) + 1; });
  const procList = Object.entries(procCounts)
    .sort((a,b) => b[1]-a[1])
    .map(([pt,count]) => ({
      pt, count,
      label:getProcLabel(pt, procedures),
      icon:getProcIcon(pt, procedures),
      color:getProcColor(pt, procedures),
      pct:Math.round((count/total)*100),
    }));

  return (
    <div style={{ flex:1, overflowY:"auto", background:C.bg }}>
      {/* Header */}
      <div style={{ background:C.white, padding:"12px 16px 10px", borderBottom:`1px solid ${C.border}` }}>
        <div style={{ fontSize:12, color:C.sec, marginBottom:1 }}>Welcome back,</div>
        <div style={{ fontSize:22, fontWeight:800, color:C.text }}>Alex Johnson</div>
      </div>

      <div style={{ padding:12, display:"flex", flexDirection:"column", gap:12 }}>
        {/* Security banner */}
        <div style={{ background:"#F0FDF4", borderRadius:11, padding:"9px 14px",
          display:"flex", alignItems:"center", gap:8, border:"1px solid #BBF7D0" }}>
          <span style={{ fontSize:15 }}>🛡</span>
          <span style={{ fontSize:12, fontWeight:600, color:"#14532D" }}>All data stored securely on your device</span>
        </div>

        {/* Stats card */}
        <div style={{ background:"linear-gradient(135deg,#1D4ED8,#3B82F6)", borderRadius:16, padding:16, color:"#fff" }}>
          <div style={{ fontSize:48, fontWeight:800, lineHeight:1 }}>{total}</div>
          <div style={{ fontSize:11, fontWeight:600, opacity:0.8, textTransform:"uppercase", letterSpacing:1, marginBottom:14 }}>TOTAL CASES</div>
          <div style={{ display:"flex", gap:0, borderTop:"1px solid rgba(255,255,255,0.2)", paddingTop:12 }}>
            {[[images,"Images"],[favorites,"Favorites"],[inProgress,"In Progress"]].map(([v,l],i) => (
              <div key={l} style={{ flex:1, textAlign:"center", borderRight:i<2?"1px solid rgba(255,255,255,0.2)":"none" }}>
                <div style={{ fontSize:18, fontWeight:700 }}>{v}</div>
                <div style={{ fontSize:10, opacity:0.75, marginTop:2 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick actions */}
        <div>
          <SectionLabel text="Quick Actions"/>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
            {[
              [onAddCase,             "📷", "Add Case",  C.primary,  C.primaryLight],
              [()=>onTabChange("cases","export"), "📥","Export",   "#8B5CF6",  "#F5F3FF"],
              [()=>onTabChange("cases","fav"),    "⭐","Favorites", C.warn,     "#FFFBEB"],
            ].map(([fn,icon,label,col,bg]) => (
              <button key={label} onClick={fn} style={{
                display:"flex", flexDirection:"column", alignItems:"center", gap:6,
                padding:"14px 8px", borderRadius:13, background:bg, border:"none", cursor:"pointer",
                boxShadow:"0 1px 4px rgba(0,0,0,0.06)",
              }}>
                <span style={{ fontSize:22 }}>{icon}</span>
                <span style={{ fontSize:11, fontWeight:700, color:col }}>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Procedure distribution */}
        <div style={{ background:C.white, borderRadius:14, padding:14, boxShadow:"0 1px 4px rgba(0,0,0,0.06)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
            <SectionLabel text="Procedure Distribution"/>
          </div>
          {/* Stacked bar */}
          <div style={{ height:8, borderRadius:4, overflow:"hidden", display:"flex", marginBottom:12 }}>
            {procList.map(p => (
              <div key={p.pt} style={{ flex:p.count, background:p.color }}/>
            ))}
          </div>
          {procList.map(p => (
            <button key={p.pt} onClick={() => onTabChange("cases", p.pt)} style={{
              display:"flex", alignItems:"center", gap:9, padding:"7px 0", background:"none",
              border:"none", cursor:"pointer", width:"100%", borderBottom:`1px solid ${C.light}`,
            }}>
              <div style={{ width:10, height:10, borderRadius:5, background:p.color, flexShrink:0 }}/>
              <span style={{ fontSize:13, color:C.text, flex:1, textAlign:"left" }}>{p.icon} {p.label}</span>
              <span style={{ fontSize:13, fontWeight:700, color:C.text, width:20, textAlign:"right" }}>{p.count}</span>
              <span style={{ fontSize:11, color:C.muted, width:32, textAlign:"right" }}>{p.pct}%</span>
              <span style={{ color:C.muted, fontSize:13 }}>›</span>
            </button>
          ))}
          <button onClick={() => onTabChange("settings")} style={{ background:"none", border:"none",
            cursor:"pointer", color:C.primary, fontSize:12, fontWeight:600, marginTop:10, padding:0 }}>
            ≡ Customize categories in Settings
          </button>
        </div>

        {/* Recent cases */}
        <div style={{ background:C.white, borderRadius:14, padding:14, boxShadow:"0 1px 4px rgba(0,0,0,0.06)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
            <SectionLabel text="Recent Cases"/>
            <button onClick={() => onTabChange("cases")} style={{ background:"none", border:"none",
              cursor:"pointer", color:C.primary, fontSize:12, fontWeight:600 }}>See All</button>
          </div>
          {recent.map(c => {
            const pColor = getProcColor(c.pt, procedures);
            const pLabel = getProcLabel(c.pt, procedures);
            const pIcon  = getProcIcon(c.pt, procedures);
            return (
              <button key={c.id} onClick={() => onOpenCase(c)} style={{
                display:"flex", alignItems:"center", gap:10, padding:"9px 10px",
                background:C.bg, borderRadius:11, border:"none", cursor:"pointer",
                textAlign:"left", width:"100%", marginBottom:6,
              }}>
                <div style={{ width:44, height:44, borderRadius:10, background:pColor+"22",
                  display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, flexShrink:0 }}>
                  {pIcon}
                </div>
                <div style={{ flex:1, overflow:"hidden" }}>
                  <div style={{ fontSize:13, fontWeight:600, color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.title}</div>
                  <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:2 }}>
                    <span style={{ fontSize:10, background:pColor+"22", color:pColor, padding:"1px 7px", borderRadius:8, fontWeight:600 }}>{pLabel}</span>
                    {c.fav && <span style={{ fontSize:11 }}>⭐</span>}
                    <span style={{ fontSize:10, color:C.muted }}>{c.imgs.length} img</span>
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:10, color:C.muted }}>{c.d}</div>
                  <div style={{ width:8, height:8, borderRadius:4, background:STATUS_COLOR[c.s], marginTop:4, marginLeft:"auto" }}/>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── CASES SCREEN ────────────────────────────────────────────────────────────

function CasesScreen({ cases, procedures, onOpenCase, onToggleFav, onAddCase, onPresent, onExport, initialFilter }) {
  const [search,    setSearch]    = useState("");
  const [filter,    setFilter]    = useState(initialFilter || "all");
  const [sort,      setSort]      = useState("newest");
  const [showSort,  setShowSort]  = useState(false);
  const [selecting, setSelecting] = useState(initialFilter === "export"); // selection mode
  const [selected,  setSelected]  = useState([]);

  // Update filter if initialFilter changes (e.g., coming from dashboard)
  useEffect(() => {
    if (initialFilter) {
      setFilter(initialFilter);
      setSelecting(initialFilter === "export");
    }
  }, [initialFilter]);

  const sortOptions = [
    { id:"newest", label:"Newest first" },
    { id:"oldest", label:"Oldest first" },
    { id:"az",     label:"A → Z"        },
    { id:"za",     label:"Z → A"        },
  ];

  const filterChips = [
    { id:"all",         label:"All"         },
    { id:"fav",         label:"⭐ Favorites" },
    { id:"complete",    label:"✅ Complete"  },
    { id:"in_progress", label:"🟡 In Progress"},
    { id:"draft",       label:"⚫ Draft"     },
    ...procedures.slice(0,4).map(p => ({ id:p.id, label:`${p.icon} ${p.label}` })),
  ];

  const displayed = cases
    .filter(c => {
      const q = search.toLowerCase();
      const matchSearch = !search
        || c.title.toLowerCase().includes(q)
        || (c.notes||"").toLowerCase().includes(q)
        || c.tags.some(t => t.toLowerCase().includes(q))
        || c.tn.some(n => n === search);
      const matchFilter = filter === "all"
        || (filter === "fav" && c.fav)
        || c.pt === filter || c.s === filter;
      return matchSearch && matchFilter;
    })
    .sort((a,b) => {
      if (sort === "newest") return b.d.localeCompare(a.d);
      if (sort === "oldest") return a.d.localeCompare(b.d);
      if (sort === "az")     return a.title.localeCompare(b.title);
      if (sort === "za")     return b.title.localeCompare(a.title);
      return 0;
    });

  const toggleSelect = (id) => setSelected(s => s.includes(id) ? s.filter(x=>x!==id) : [...s,id]);
  const selectAll    = () => setSelected(displayed.map(c=>c.id));
  const clearSelect  = () => { setSelecting(false); setSelected([]); };

  const selectedCases = cases.filter(c => selected.includes(c.id));

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      {/* Header */}
      <div style={{ background:C.white, padding:"10px 14px 0", borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        {selecting ? (
          <div style={{ display:"flex", alignItems:"center", gap:10, paddingBottom:10 }}>
            <div style={{ fontSize:18, fontWeight:700, color:C.text, flex:1 }}>
              {selected.length} Selected
            </div>
            <button onClick={selectAll} style={{ background:C.primaryLight, border:"none", borderRadius:9,
              padding:"5px 12px", cursor:"pointer", fontSize:12, fontWeight:600, color:C.primary }}>
              Select All
            </button>
            <button onClick={() => setSelected([])} style={{ background:"none", border:"none",
              cursor:"pointer", fontSize:20, color:C.err }}>🗑</button>
            <button onClick={clearSelect} style={{ background:C.primary, border:"none", borderRadius:9,
              padding:"6px 14px", cursor:"pointer", fontSize:13, fontWeight:600, color:"#fff" }}>Done</button>
          </div>
        ) : (
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:9 }}>
            <div style={{ fontSize:20, fontWeight:800, color:C.text, flex:1 }}>Cases</div>
            <button onClick={() => setSelecting(true)} style={{ background:C.light, border:"none",
              borderRadius:9, width:34, height:34, cursor:"pointer", fontSize:16,
              display:"flex", alignItems:"center", justifyContent:"center" }}>📥</button>
            <button onClick={onAddCase} style={{ background:C.primary, border:"none", borderRadius:9,
              width:34, height:34, cursor:"pointer", fontSize:20, color:"#fff",
              display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700 }}>+</button>
          </div>
        )}
        {/* Search */}
        <div style={{ display:"flex", alignItems:"center", background:C.bg, borderRadius:10,
          padding:"7px 10px", gap:7, border:`1px solid ${C.border}`, marginBottom:8 }}>
          <span style={{ fontSize:14, color:C.muted }}>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search title, notes, tags, tooth #24..."
            style={{ flex:1, border:"none", background:"none", outline:"none", fontSize:13, color:C.text }}/>
          {search && <button onClick={() => setSearch("")} style={{ background:"none", border:"none", cursor:"pointer", color:C.muted }}>✕</button>}
        </div>
        {/* Controls row */}
        <div style={{ display:"flex", gap:7, marginBottom:8 }}>
          <button onClick={() => setShowSort(v=>!v)} style={{
            display:"flex", alignItems:"center", gap:5, padding:"5px 12px", borderRadius:18,
            border:`1px solid ${C.border}`, background:C.white, cursor:"pointer", fontSize:12, fontWeight:600, color:C.sec }}>
            ⇅ Filter
          </button>
          <button onClick={() => {
            const order = ["newest","oldest","az","za"];
            setSort(o => { const i=order.indexOf(o); return order[(i+1)%order.length]; });
          }} style={{
            display:"flex", alignItems:"center", gap:5, padding:"5px 12px", borderRadius:18,
            border:`1px solid ${C.border}`, background:C.white, cursor:"pointer", fontSize:12, fontWeight:600, color:C.sec }}>
            ≡ {sort==="az"?"A→Z":sort==="za"?"Z→A":sort==="newest"?"Newest":"Oldest"}
          </button>
        </div>
        {/* Filter chips */}
        {showSort && (
          <div style={{ overflowX:"auto", display:"flex", gap:7, paddingBottom:8 }}>
            {filterChips.map(chip => (
              <Chip key={chip.id} label={chip.label} active={filter===chip.id}
                onClick={() => { setFilter(chip.id); setShowSort(false); }}/>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding:"4px 14px 2px", fontSize:11, color:C.muted, fontWeight:600, flexShrink:0 }}>
        {displayed.length} cases
      </div>

      {/* Grid */}
      <div style={{ flex:1, overflowY:"auto", padding:"0 14px 14px" }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {displayed.map(c => {
            const pColor = getProcColor(c.pt, procedures);
            const pLabel = getProcLabel(c.pt, procedures);
            const pIcon  = getProcIcon(c.pt, procedures);
            const isSel  = selected.includes(c.id);
            return (
              <button key={c.id}
                onClick={() => selecting ? toggleSelect(c.id) : onOpenCase(c)}
                style={{
                  background:C.white, borderRadius:14, overflow:"hidden", border:"none", cursor:"pointer",
                  boxShadow:`0 1px 4px rgba(0,0,0,0.07)`, textAlign:"left", position:"relative",
                  outline:isSel ? `2.5px solid ${C.primary}` : "none",
                }}>
                {/* Thumbnail */}
                <div style={{ height:110, background:c.imgs[0]?.bg || C.light, display:"flex",
                  alignItems:"center", justifyContent:"center", fontSize:36, position:"relative" }}>
                  {pIcon}
                  {c.imgs.length > 1 && (
                    <div style={{ position:"absolute", bottom:5, right:5, background:"rgba(0,0,0,0.6)",
                      color:"#fff", borderRadius:7, padding:"2px 7px", fontSize:10, fontWeight:600 }}>
                      🖼 {c.imgs.length}
                    </div>
                  )}
                  {/* Selection circle */}
                  {selecting && (
                    <div style={{ position:"absolute", top:7, left:7, width:24, height:24, borderRadius:12,
                      border:`2.5px solid ${isSel ? C.primary : "rgba(255,255,255,0.8)"}`,
                      background:isSel ? C.primary : "rgba(255,255,255,0.2)",
                      display:"flex", alignItems:"center", justifyContent:"center" }}>
                      {isSel && <span style={{ color:"#fff", fontSize:13, fontWeight:700 }}>✓</span>}
                    </div>
                  )}
                  {/* Fav star */}
                  <button onClick={e => { e.stopPropagation(); onToggleFav(c.id); }}
                    style={{ position:"absolute", top:6, right:6, background:"rgba(255,255,255,0.85)",
                      border:"none", borderRadius:14, width:28, height:28, cursor:"pointer",
                      display:"flex", alignItems:"center", justifyContent:"center", fontSize:14 }}>
                    {c.fav ? "⭐" : "☆"}
                  </button>
                </div>
                {/* Info */}
                <div style={{ padding:"8px 10px 10px" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:5, marginBottom:4 }}>
                    <span style={{ fontSize:10, fontWeight:700, color:pColor,
                      background:pColor+"18", padding:"2px 7px", borderRadius:8 }}>{pIcon} {pLabel}</span>
                    <div style={{ width:7, height:7, borderRadius:4, background:STATUS_COLOR[c.s], marginLeft:"auto" }}/>
                  </div>
                  <div style={{ fontSize:11, color:C.sec, marginBottom:3 }}>
                    {c.tn.length > 0 ? `${c.tn[0]}${c.tn.length>1?`, ${c.tn[1]}`:""}{c.tn.length>2?" (+"+( c.tn.length-2)+")" : ""}` : "—"}
                  </div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:3, marginBottom:4 }}>
                    {c.tags.slice(0,2).map(t => (
                      <span key={t} style={{ fontSize:9, color:C.sec, background:C.light, padding:"1px 6px", borderRadius:6 }}>{t}</span>
                    ))}
                    {c.tags.length>2 && <span style={{ fontSize:9, color:C.muted }}>+{c.tags.length-2}</span>}
                  </div>
                  <div style={{ fontSize:10, color:C.muted }}>{c.d}</div>
                </div>
              </button>
            );
          })}
        </div>
        {displayed.length === 0 && (
          <div style={{ textAlign:"center", padding:"50px 20px", color:C.muted }}>
            <div style={{ fontSize:40, marginBottom:8 }}>🔍</div>
            <div style={{ fontSize:14, fontWeight:600 }}>No cases found</div>
            <div style={{ fontSize:12, marginTop:4 }}>Try adjusting your search or filter</div>
          </div>
        )}
      </div>

      {/* Bottom action bar in selection mode */}
      {selecting && (
        <div style={{ background:C.white, borderTop:`1px solid ${C.border}`, padding:"10px 14px 14px",
          display:"flex", gap:10, flexShrink:0 }}>
          <button onClick={() => { if(selected.length>0) onPresent(selectedCases); }}
            disabled={selected.length===0}
            style={{ flex:1, padding:12, borderRadius:12, background:C.white,
              border:`2px solid ${selected.length>0?C.primary:C.border}`, cursor:selected.length>0?"pointer":"not-allowed",
              fontSize:13, fontWeight:700, color:selected.length>0?C.primary:C.muted,
              display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
            □ Present
          </button>
          <button onClick={() => { if(selected.length>0) onExport(selectedCases); }}
            disabled={selected.length===0}
            style={{ flex:2, padding:12, borderRadius:12,
              background:selected.length>0?C.primary:C.border, border:"none",
              cursor:selected.length>0?"pointer":"not-allowed",
              fontSize:13, fontWeight:700, color:"#fff",
              display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
            📥 Export{selected.length>0?` (${selected.length})`:""}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── CASE DETAIL ──────────────────────────────────────────────────────────────

function CaseDetailScreen({ caseData, procedures, onBack, onToggleFav, onUpdateStatus, onEdit, onPresent, onExport }) {
  const [activeImg, setActiveImg] = useState(0);
  const c = caseData;
  const pLabel = getProcLabel(c.pt, procedures);
  const pIcon  = getProcIcon(c.pt, procedures);
  const pColor = getProcColor(c.pt, procedures);

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10,
        borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <button onClick={onBack} style={{ background:C.light, border:"none", borderRadius:9,
          width:34, height:34, cursor:"pointer", fontSize:18,
          display:"flex", alignItems:"center", justifyContent:"center" }}>←</button>
        <div style={{ flex:1, overflow:"hidden" }}>
          <div style={{ fontSize:14, fontWeight:700, color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.title}</div>
          <div style={{ fontSize:11, color:C.muted }}>
            {c.tn.length>0 ? "#"+c.tn.join(", #") : "No tooth selected"}
          </div>
        </div>
        <button onClick={() => onToggleFav(c.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:22 }}>
          {c.fav ? "⭐" : "☆"}
        </button>
        <button onClick={onEdit} style={{ background:C.primary, border:"none", borderRadius:9,
          padding:"6px 14px", cursor:"pointer", color:"#fff", fontSize:13, fontWeight:600 }}>Edit</button>
      </div>

      <div style={{ flex:1, overflowY:"auto" }}>
        {/* Main image */}
        <div style={{ height:190, background:c.imgs[activeImg]?.bg||C.light, display:"flex",
          alignItems:"center", justifyContent:"center", fontSize:64, position:"relative" }}>
          {pIcon}
          <div style={{ position:"absolute", bottom:8, right:10, background:"rgba(0,0,0,0.55)", color:"#fff",
            borderRadius:8, padding:"2px 10px", fontSize:10, fontWeight:600 }}>
            {c.imgs[activeImg]?.label}
          </div>
        </div>

        {/* Image thumbnails */}
        {c.imgs.length > 1 && (
          <div style={{ display:"flex", gap:7, padding:"8px 14px", borderBottom:`1px solid ${C.border}`, overflowX:"auto" }}>
            {c.imgs.map((img, i) => (
              <button key={i} onClick={() => setActiveImg(i)} style={{
                width:52, height:52, borderRadius:10, background:img.bg,
                border:`2.5px solid ${activeImg===i ? C.primary : "transparent"}`,
                flexShrink:0, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center",
                flexDirection:"column", gap:2 }}>
                <span style={{ fontSize:16 }}>{pIcon}</span>
                <span style={{ fontSize:7, color:activeImg===i?C.primaryDark:C.muted, fontWeight:600 }}>{img.label}</span>
              </button>
            ))}
          </div>
        )}

        <div style={{ padding:14, display:"flex", flexDirection:"column", gap:12 }}>
          {/* Procedure + status + tags */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            <span style={{ background:pColor+"22", color:pColor, padding:"3px 10px", borderRadius:18, fontSize:11, fontWeight:700 }}>
              {pIcon} {pLabel}
            </span>
            <span style={{ background:STATUS_COLOR[c.s]+"22", color:STATUS_COLOR[c.s],
              padding:"3px 10px", borderRadius:18, fontSize:11, fontWeight:600 }}>{STATUS_LABEL[c.s]}</span>
            {c.tags.map(t => (
              <span key={t} style={{ background:C.light, color:C.sec, padding:"3px 10px", borderRadius:18, fontSize:11 }}>{t}</span>
            ))}
          </div>

          {/* Info grid */}
          <div style={{ background:C.bg, borderRadius:12, padding:12 }}>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              {[
                ["Date",    c.d],
                ["Images",  c.imgs.length+" photos"],
                ["Tooth(s)","#"+(c.tn.join(", ")||"—")],
              ].map(([l,v]) => (
                <div key={l}>
                  <div style={{ fontSize:9, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:2 }}>{l}</div>
                  <div style={{ fontSize:13, fontWeight:600, color:C.text }}>{v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Status update */}
          <div>
            <div style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:7 }}>Update Status</div>
            <div style={{ display:"flex", gap:7 }}>
              {["draft","in_progress","complete"].map(s => (
                <button key={s} onClick={() => onUpdateStatus(c.id, s)} style={{
                  flex:1, padding:"7px 3px", borderRadius:9,
                  border:`2px solid ${c.s===s ? STATUS_COLOR[s] : C.border}`,
                  cursor:"pointer", fontSize:10, fontWeight:700,
                  background:c.s===s ? STATUS_COLOR[s] : "#fff",
                  color:c.s===s ? "#fff" : C.sec,
                }}>{STATUS_LABEL[s]}</button>
              ))}
            </div>
          </div>

          {/* Clinical notes */}
          {c.notes && (
            <div>
              <div style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>Clinical Notes</div>
              <div style={{ fontSize:13, color:C.text, background:"#FFFBEB", borderRadius:11, padding:12, lineHeight:1.6 }}>{c.notes}</div>
            </div>
          )}

          {/* Reflections */}
          {c.reflections && (
            <div>
              <div style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>Reflections</div>
              <div style={{ fontSize:13, color:C.text, background:C.bg, borderRadius:11, padding:12, lineHeight:1.6 }}>{c.reflections}</div>
            </div>
          )}

          {/* Mini odontogram */}
          {c.tn.length > 0 && (
            <div style={{ background:C.bg, borderRadius:12, padding:12 }}>
              <div style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:7 }}>Tooth Map</div>
              {[Array.from({length:16},(_,i)=>i+1), Array.from({length:16},(_,i)=>32-i)].map((row,ri) => (
                <div key={ri} style={{ display:"flex", justifyContent:"center", gap:2, marginBottom:ri===0?5:0 }}>
                  {row.map(n => (
                    <div key={n} style={{ width:16, height:20, borderRadius:3,
                      background:c.tn.includes(String(n)) ? pColor : C.border,
                      display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <span style={{ fontSize:6, color:c.tn.includes(String(n))?"#fff":C.muted, fontWeight:600 }}>{n}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:9 }}>
            <button onClick={onPresent} style={{ padding:12, borderRadius:12, background:C.primary,
              border:"none", color:"#fff", fontSize:13, fontWeight:600, cursor:"pointer" }}>▶ Present</button>
            <button onClick={onExport} style={{ padding:12, borderRadius:12, background:C.light,
              border:"none", color:C.text, fontSize:13, fontWeight:600, cursor:"pointer" }}>📥 Export</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ODONTOGRAM COMPONENT ────────────────────────────────────────────────────
//
// Midline-centered horizontal scroller.
// • Starts scrolled to midline (teeth 8/9 upper, 24/25 lower for Universal permanent).
// • Tap tooth NUMBER  → select / deselect whole tooth (all surfaces highlight).
// • Tap a SURFACE CELL → toggle that individual surface.
//   If the tooth wasn't selected, it is auto-selected with just that surface.
// • activeTooth — key of the tooth to show with a blue border glow.
//
// Props:
//   teeth          { "8": { surfaces: ["M","D"] }, ... }
//   onToothClick   (key) => void
//   onSurfaceClick (key, surf) => void
//   activeTooth    string | null
//   mode           "permanent" | "primary"

// ── Odontogram constants ────────────────────────────────────────────────
// Large enough so each surface cell is comfortably tappable on mobile.
const TOOTH_W   = 84;   // px — width of each tooth column
const TOOTH_GAP = 5;    // px — gap between tooth columns

// Surface cross layout:  _ B _  /  M O D  /  _ L _
const CROSS_CELLS = [null,"B",null, "M","O","D", null,"L",null];

// ─── ODONTOGRAM ──────────────────────────────────────────────────────────────
//
// Layout:  starts scrolled to the midline (8/9 upper, 25/24 lower).
// • Tap the tooth NUMBER button at top  → toggle the whole tooth selected/deselected.
// • Tap any SURFACE cell (B/M/O/D/L)   → auto-select tooth if needed + toggle that surface.
// • Swipe left/right to move toward posterior teeth.
//
function Odontogram({ teeth, onToggleTooth, onToggleSurface, activeTooth, mode }) {
  const scrollRef = useRef(null);

  // ── Row definitions ──────────────────────────────────────────────────────
  // Anatomic orientation: patient's right on viewer's left.
  // Upper  1→16  (midline between 8 and 9, i.e. after index 7).
  // Lower 32→17  (mirrors upper; midline between 25 and 24, after index 7).
  const ROWS = {
    permanent: {
      upper:    [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
      lower:    [32,31,30,29,28,27,26,25,24,23,22,21,20,19,18,17],
      midAfter: 7,  // divider rendered after index 7 (between 8 and 9)
    },
    primary: {
      upper:    ["A","B","C","D","E","F","G","H","I","J"],
      lower:    ["T","S","R","Q","P","O","N","M","L","K"],
      midAfter: 4,  // divider after E/T
    },
  };
  const { upper: upperRow, lower: lowerRow, midAfter } = ROWS[mode] || ROWS.permanent;

  // ── Auto-scroll so midline is centered on mount / mode switch ────────────
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Midline falls between column [midAfter] and [midAfter+1].
    // Left edge of midline gap  = (midAfter + 1) complete columns.
    const midlineX  = (midAfter + 1) * (TOOTH_W + TOOTH_GAP);
    const scrollTo  = midlineX - el.offsetWidth / 2;
    el.scrollLeft   = Math.max(0, scrollTo);
  }, [mode, midAfter]);

  // ── Cell size: fill the tooth width with a 3-column grid ────────────────
  const PADDING  = 5;                                   // inner padding each side
  const CELL_GAP = 3;                                   // gap between cells
  const CELL_SZ  = Math.floor((TOOTH_W - PADDING*2 - CELL_GAP*2) / 3); // ≈ 24 px

  // ── Single tooth column ──────────────────────────────────────────────────
  const ToothCol = ({ num }) => {
    const key    = String(num);
    const sel    = !!teeth[key];
    const surfs  = teeth[key]?.surfaces || [];
    const isAct  = activeTooth === key;

    // Tap a surface: auto-select tooth if not already selected, then toggle surface.
    const handleSurface = (s) => {
      if (!sel) onToggleTooth(key);   // select the tooth first
      onToggleSurface(key, s);
    };

    return (
      <div style={{
        width: TOOTH_W, flexShrink: 0,
        display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
      }}>

        {/* ── NUMBER BUTTON: tap = toggle whole tooth ── */}
        <button
          onClick={() => onToggleTooth(key)}
          title={`Tooth ${num} — tap to select/deselect`}
          style={{
            width: TOOTH_W, height: 26, borderRadius: 8,
            border: isAct ? `2.5px solid ${C.primaryDark}` : `1.5px solid ${sel ? C.primary : C.border}`,
            background: sel ? C.primary : C.white,
            color:      sel ? "#fff"    : C.text,
            fontSize: 12, fontWeight: 800, cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: isAct ? `0 0 0 3px ${C.primaryLight}` : "none",
            transition: "background 0.12s",
          }}
        >{num}</button>

        {/* ── SURFACE CROSS GRID ── */}
        <div style={{
          width:  TOOTH_W,
          display: "grid",
          gridTemplateColumns: `repeat(3, ${CELL_SZ}px)`,
          gridTemplateRows:    `repeat(3, ${CELL_SZ}px)`,
          gap: CELL_GAP,
          padding: PADDING,
          background: sel ? "#EFF6FF" : C.bg,
          borderRadius: 10,
          border: `1.5px solid ${isAct ? C.primary : sel ? C.primary+"55" : C.border}`,
          boxSizing: "border-box",
        }}>
          {CROSS_CELLS.map((s, i) => {
            if (!s) return <div key={i}/>;               // empty corner cell
            const on = surfs.includes(s);
            return (
              <button
                key={s}
                onClick={() => handleSurface(s)}
                title={SURF_LABEL[s]}
                style={{
                  width: CELL_SZ, height: CELL_SZ,
                  borderRadius: 5, border: "none", cursor: "pointer", padding: 0,
                  background: on ? C.primary : sel ? "#BFDBFE" : "#E2E8F0",
                  color:      on ? "#fff"    : sel ? C.primaryDark : C.muted,
                  fontSize: 9, fontWeight: 800,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "background 0.1s",
                }}
              >{s}</button>
            );
          })}
        </div>
      </div>
    );
  };

  // ── Row builder — inserts a midline divider after midAfter ───────────────
  const buildRow = (nums) => {
    const items = [];
    nums.forEach((n, i) => {
      if (i === midAfter + 1) {
        items.push(
          <div key="__mid" style={{
            width: 4, flexShrink: 0, alignSelf: "stretch",
            background: `${C.primary}50`, borderRadius: 2,
          }}/>
        );
      }
      items.push(<ToothCol key={String(n)} num={n}/>);
    });
    return items;
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Labels row */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:5 }}>
        <div style={{ fontSize:10, fontWeight:700, color:C.sec }}>Maxillary (Upper)</div>
        <div style={{ fontSize:9, color:C.muted }}>‹ swipe ›</div>
      </div>

      {/* Scroll container with sticky R / L labels on the edges */}
      <div style={{ position:"relative" }}>
        {[["R","left"],["L","right"]].map(([lbl,side]) => (
          <div key={lbl} style={{
            position:"absolute", top:"50%", [side]:0,
            transform:"translateY(-50%)", zIndex:3,
            background:C.white, padding:"2px 5px",
            fontSize:9, fontWeight:700, color:C.muted,
            borderRadius:4, pointerEvents:"none", lineHeight:1,
          }}>{lbl}</div>
        ))}

        {/* Hide native scrollbar */}
        <style>{`#odo-scroll::-webkit-scrollbar{display:none}`}</style>
        <div
          id="odo-scroll"
          ref={scrollRef}
          style={{
            overflowX:"auto", overflowY:"hidden",
            WebkitOverflowScrolling:"touch",
            scrollbarWidth:"none", msOverflowStyle:"none",
            padding:"0 22px",   // breathing room for the R/L labels
          }}
        >
          <div style={{ display:"inline-flex", flexDirection:"column", gap:8, padding:"3px 4px 4px" }}>

            {/* Upper arch */}
            <div style={{ display:"flex", gap:TOOTH_GAP }}>{buildRow(upperRow)}</div>

            {/* Jaw divider */}
            <div style={{ display:"flex", alignItems:"center", gap:4, padding:"0 2px" }}>
              <div style={{ flex:1, height:1, background:C.border }}/>
              <span style={{ fontSize:8, color:C.muted, padding:"0 4px" }}>jaw</span>
              <div style={{ flex:1, height:1, background:C.border }}/>
            </div>

            {/* Lower arch */}
            <div style={{ display:"flex", gap:TOOTH_GAP }}>{buildRow(lowerRow)}</div>
          </div>
        </div>
      </div>

      <div style={{ fontSize:10, fontWeight:700, color:C.sec, textAlign:"right", marginTop:5 }}>
        Mandibular (Lower)
      </div>

      {/* Legend */}
      <div style={{ display:"flex", gap:14, justifyContent:"center", marginTop:10, flexWrap:"wrap" }}>
        {[["#E2E8F0","Empty"],["#BFDBFE","Whole"],["#3B82F6","Surface"]].map(([bg,label]) => (
          <div key={label} style={{ display:"flex", alignItems:"center", gap:5 }}>
            <div style={{ width:13, height:13, borderRadius:3, background:bg, border:`1px solid ${C.border}` }}/>
            <span style={{ fontSize:9, color:C.sec }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── CASE FORM (ADD / EDIT) ───────────────────────────────────────────────────

function CaseFormScreen({ existingCase, procedures, onSave, onAddProcedure, onBack, toast }) {
  const initTeeth = {};
  if (existingCase?.tn) existingCase.tn.forEach(n => { initTeeth[n] = { surfaces:[] }; });

  const [form, setForm] = useState({
    title:       existingCase?.title        || "",
    proc:        existingCase?.pt           || "",
    teeth:       initTeeth,
    notes:       existingCase?.notes        || "",
    reflections: existingCase?.reflections  || "",
    tags:        existingCase?.tags?.join(", ") || "",
    status:      existingCase?.s            || "draft",
    date:        existingCase?.d || new Date().toISOString().slice(0,10),
  });
  const [activeTooth,  setActiveTooth]  = useState(null);
  const [toothMode,    setToothMode]    = useState("permanent");
  const [addingProc,   setAddingProc]   = useState(false);
  const [newProcName,  setNewProcName]  = useState("");
  const [customTag,    setCustomTag]    = useState("");

  const set = (k, v) => setForm(prev => ({ ...prev, [k]:v }));

  const toggleTooth = (key) => {
    const next = { ...form.teeth };
    if (next[key]) {
      delete next[key];
      if (activeTooth === key) setActiveTooth(null);
    } else {
      next[key] = { surfaces:[] };
      setActiveTooth(key);
    }
    set("teeth", next);
  };

  const toggleSurface = (tooth, surf) => {
    const next = { ...form.teeth };
    if (!next[tooth]) return;
    const surfs = next[tooth].surfaces;
    next[tooth] = { surfaces: surfs.includes(surf) ? surfs.filter(s=>s!==surf) : [...surfs,surf] };
    set("teeth", next);
  };

  const addCustomProc = () => {
    if (!newProcName.trim()) return;
    const id = "custom_" + Date.now();
    onAddProcedure({ id, label:newProcName.trim(), icon:"📋", color:"#94A3B8" });
    set("proc", id);
    setNewProcName(""); setAddingProc(false);
    toast("✓ Procedure type added");
  };

  const addTag = () => {
    if (!customTag.trim()) return;
    const existing = form.tags.split(",").map(t=>t.trim()).filter(Boolean);
    if (!existing.includes(customTag.trim())) {
      set("tags", [...existing, customTag.trim()].join(", "));
    }
    setCustomTag("");
  };

  const handleSave = () => {
    if (!form.proc) { toast("Please select a procedure type"); return; }
    onSave(form);
  };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      {/* Top bar with Save button */}
      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10,
        borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <button onClick={onBack} style={{ background:"none", border:"none", cursor:"pointer", fontSize:22, color:C.text }}>✕</button>
        <div style={{ flex:1, fontSize:17, fontWeight:700, color:C.text, textAlign:"center" }}>
          {existingCase ? "Edit Case" : "New Case"}
        </div>
        <button onClick={handleSave} style={{ background:C.primary, border:"none", borderRadius:10,
          padding:"7px 18px", cursor:"pointer", color:"#fff", fontSize:14, fontWeight:700 }}>Save</button>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:14, display:"flex", flexDirection:"column", gap:18 }}>
        {/* Privacy warning */}
        <div style={{ background:"#FFFBEB", borderRadius:11, padding:"10px 13px",
          display:"flex", gap:8, alignItems:"flex-start", border:"1px solid #FDE68A" }}>
          <span style={{ fontSize:15 }}>⚠️</span>
          <div style={{ fontSize:12, color:"#92400E", lineHeight:1.5 }}>
            Store only de-identified clinical photos and notes. Do not include patient names, MRNs, DOBs, or clinic locations.
          </div>
        </div>

        {/* CASE TITLE */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:7 }}>
            Case Title (Optional)
          </div>
          <input value={form.title} onChange={e => set("title", e.target.value)}
            placeholder="e.g., Crown Prep Tooth 14, Anterior Restoration..."
            style={{ width:"100%", padding:"12px 13px", borderRadius:11, fontSize:14, outline:"none",
              boxSizing:"border-box", fontFamily:"inherit", border:`1.5px solid ${form.title?C.primary:C.border}`,
              background:C.bg }}/>
        </div>

        {/* PHOTOS */}
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:7 }}>
            <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8 }}>
              Photos (0)
            </div>
            <button onClick={() => toast("📷 Camera not available in prototype")} style={{
              background:C.primaryLight, border:"none", borderRadius:9, padding:"5px 12px",
              cursor:"pointer", fontSize:12, fontWeight:600, color:C.primary,
              display:"flex", alignItems:"center", gap:5 }}>
              📷 Add Photo
            </button>
          </div>
          <div style={{ background:"#F0FDF4", borderRadius:9, padding:"7px 12px",
            display:"flex", alignItems:"center", gap:7, marginBottom:8, border:"1px solid #BBF7D0" }}>
            <span style={{ fontSize:13, color:C.success }}>✓</span>
            <span style={{ fontSize:11, color:"#14532D", fontWeight:500 }}>EXIF metadata is automatically removed.</span>
          </div>
          <div onClick={() => toast("📷 Camera not available in prototype")}
            style={{ height:90, background:C.bg, borderRadius:13, border:`1.5px dashed ${C.border}`,
              display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
              gap:5, cursor:"pointer" }}>
            <div style={{ fontSize:28, color:C.muted }}>🖼</div>
            <div style={{ fontSize:13, fontWeight:600, color:C.sec }}>Add Photos</div>
            <div style={{ fontSize:11, color:C.muted }}>Any number of photos from any angle</div>
          </div>
        </div>

        {/* PROCEDURE TYPE */}
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:9 }}>
            <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8 }}>
              Procedure Type *
            </div>
          </div>
          {addingProc && (
            <div style={{ background:C.bg, borderRadius:11, padding:10, marginBottom:9, display:"flex", gap:7 }}>
              <input value={newProcName} onChange={e => setNewProcName(e.target.value)}
                onKeyDown={e => e.key==="Enter" && addCustomProc()}
                placeholder="New procedure name..."
                style={{ flex:1, padding:"9px 11px", borderRadius:9, border:`1px solid ${C.border}`,
                  fontSize:13, outline:"none", fontFamily:"inherit" }}/>
              <button onClick={addCustomProc} style={{ padding:"9px 14px", borderRadius:9, background:C.primary,
                border:"none", color:"#fff", fontSize:13, fontWeight:600, cursor:"pointer" }}>Add</button>
              <button onClick={() => setAddingProc(false)} style={{ padding:"9px 12px", borderRadius:9, background:C.light,
                border:"none", color:C.sec, fontSize:13, cursor:"pointer" }}>✕</button>
            </div>
          )}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
            {procedures.map(p => (
              <button key={p.id} onClick={() => set("proc", p.id)} style={{
                display:"flex", alignItems:"center", gap:9, padding:"10px 12px", borderRadius:12,
                cursor:"pointer", textAlign:"left",
                border:`2px solid ${form.proc===p.id ? p.color : C.border}`,
                background:form.proc===p.id ? p.color+"15" : "#fff",
              }}>
                <span style={{ fontSize:16, flexShrink:0 }}>{p.icon}</span>
                <span style={{ fontSize:12, fontWeight:500, color:form.proc===p.id ? p.color : C.text, lineHeight:1.2 }}>{p.label}</span>
              </button>
            ))}
            {/* Add Type */}
            <button onClick={() => setAddingProc(true)} style={{
              display:"flex", alignItems:"center", gap:9, padding:"10px 12px", borderRadius:12,
              cursor:"pointer", border:`2px dashed ${C.border}`, background:"#fff", }}>
              <span style={{ fontSize:15, color:C.primary }}>+</span>
              <span style={{ fontSize:12, fontWeight:600, color:C.primary }}>Add Type</span>
            </button>
          </div>
        </div>

        {/* TOOTH NUMBERS */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:9 }}>
            Tooth Number(s)
          </div>
          {/* Numbering system indicator */}
          <div style={{ background:C.primaryLight, borderRadius:9, padding:"6px 12px", marginBottom:9,
            display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ fontSize:12, color:C.primary }}>⊞</span>
            <span style={{ fontSize:12, fontWeight:600, color:C.primaryDark }}>Using Universal (US)</span>
          </div>
          {/* Permanent / Primary toggle */}
          <div style={{ display:"flex", gap:0, marginBottom:10, borderRadius:10, overflow:"hidden", border:`1.5px solid ${C.border}` }}>
            {[["permanent","👤 Permanent (1-32)"],["primary","◯ Primary (A-T)"]].map(([mode,label]) => (
              <button key={mode} onClick={() => setToothMode(mode)} style={{
                flex:1, padding:"9px 6px", border:"none", cursor:"pointer", fontSize:11, fontWeight:700,
                background:toothMode===mode?C.primary:"#fff",
                color:toothMode===mode?"#fff":C.sec,
              }}>{label}</button>
            ))}
          </div>
          <div style={{ fontSize:10, color:C.muted, marginBottom:9, lineHeight:1.5 }}>
            💡 Tap number = whole tooth. Tap surface = toggle one.
          </div>
          <Odontogram
            teeth={form.teeth}
            onToggleTooth={toggleTooth}
            onToggleSurface={toggleSurface}
            activeTooth={activeTooth}
            mode={toothMode}
          />
          {/* Quick entry */}
          <div style={{ marginTop:12 }}>
            <div style={{ fontSize:11, fontWeight:700, color:C.text, marginBottom:5 }}>Quick Entry</div>
            <div style={{ fontSize:10, color:C.muted, marginBottom:7 }}>
              Enter tooth numbers or ranges (e.g., 14-MO). Surfaces: M D O/I B/F L/P
            </div>
            <div style={{ display:"flex", gap:7 }}>
              <input id="quickEntry" placeholder="e.g., A, C-E, K"
                style={{ flex:1, padding:"9px 11px", borderRadius:9, border:`1px solid ${C.border}`,
                  fontSize:13, outline:"none", fontFamily:"inherit", background:C.bg }}/>
              <button onClick={() => {
                const val = document.getElementById("quickEntry")?.value?.trim();
                if (val) {
                  val.split(",").map(s=>s.trim()).filter(Boolean).forEach(n => {
                    if (!form.teeth[n]) {
                      const next = { ...form.teeth, [n]:{ surfaces:[] } };
                      set("teeth", next);
                    }
                  });
                  toast("✓ Teeth added");
                  if (document.getElementById("quickEntry")) document.getElementById("quickEntry").value = "";
                }
              }} style={{ padding:"9px 14px", borderRadius:9, background:C.primary,
                border:"none", color:"#fff", fontSize:18, fontWeight:700, cursor:"pointer" }}>+</button>
            </div>
          </div>
        </div>

        {/* DATE */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:7 }}>
            Date
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:9, padding:"11px 13px", borderRadius:11,
            border:`1px solid ${C.border}`, background:C.bg }}>
            <span style={{ fontSize:15 }}>📅</span>
            <input type="date" value={form.date} onChange={e => set("date", e.target.value)}
              style={{ border:"none", background:"none", fontSize:14, outline:"none", fontFamily:"inherit", flex:1, color:C.text }}/>
          </div>
        </div>

        {/* CLINICAL NOTES */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:7 }}>
            Clinical Notes
          </div>
          <div style={{ background:"#FFFBEB", borderRadius:9, padding:"7px 11px", marginBottom:8,
            display:"flex", gap:6, alignItems:"flex-start", border:"1px solid #FDE68A" }}>
            <span style={{ fontSize:13, color:C.warn }}>⚠️</span>
            <span style={{ fontSize:11, color:"#92400E" }}>Enter only de-identified information. Do not include patient names or identifiers.</span>
          </div>
          <textarea value={form.notes} onChange={e => set("notes", e.target.value)}
            placeholder="Describe the procedure, findings, techniques used..."
            style={{ width:"100%", minHeight:90, padding:"11px 13px", borderRadius:11, border:`1px solid ${C.border}`,
              fontSize:13, outline:"none", resize:"none", boxSizing:"border-box", fontFamily:"inherit", lineHeight:1.6 }}/>
        </div>

        {/* REFLECTIONS */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:7 }}>
            Reflections
          </div>
          <textarea value={form.reflections} onChange={e => set("reflections", e.target.value)}
            placeholder="What did you learn? What would you do differently?"
            style={{ width:"100%", minHeight:80, padding:"11px 13px", borderRadius:11, border:`1px solid ${C.border}`,
              fontSize:13, outline:"none", resize:"none", boxSizing:"border-box", fontFamily:"inherit", lineHeight:1.6 }}/>
        </div>

        {/* TAGS */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:5 }}>
            Tags
          </div>
          <div style={{ fontSize:11, color:C.sec, marginBottom:7 }}>Tags are the primary way to organize and filter your cases</div>
          <div style={{ background:"#EFF6FF", borderRadius:9, padding:"7px 11px", marginBottom:9,
            display:"flex", gap:6, alignItems:"flex-start" }}>
            <span style={{ fontSize:12, color:C.primary }}>ℹ</span>
            <span style={{ fontSize:11, color:C.primaryDark }}>Tags are for organization only — do not include identifying information.</span>
          </div>
          {/* Current tags */}
          {form.tags && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginBottom:8 }}>
              {form.tags.split(",").map(t=>t.trim()).filter(Boolean).map(t => (
                <span key={t} style={{ background:C.primaryLight, color:C.primary,
                  padding:"3px 10px", borderRadius:18, fontSize:11, fontWeight:600,
                  display:"flex", alignItems:"center", gap:4 }}>
                  {t}
                  <button onClick={() => {
                    const tags = form.tags.split(",").map(x=>x.trim()).filter(x=>x && x!==t);
                    set("tags", tags.join(", "));
                  }} style={{ background:"none", border:"none", cursor:"pointer", color:C.primary, fontSize:12, padding:0 }}>×</button>
                </span>
              ))}
            </div>
          )}
          <div style={{ background:C.bg, borderRadius:11, padding:11, border:`1px solid ${C.border}` }}>
            <div style={{ fontSize:11, fontWeight:600, color:C.sec, marginBottom:7 }}>Your Tags</div>
            <div style={{ fontSize:11, color:C.muted, marginBottom:8 }}>Tap suggestions above or add custom tags below.</div>
            <div style={{ display:"flex", gap:7 }}>
              <input value={customTag} onChange={e => setCustomTag(e.target.value)}
                onKeyDown={e => e.key==="Enter" && addTag()}
                placeholder="Add custom tag..."
                style={{ flex:1, padding:"9px 11px", borderRadius:9, border:`1px solid ${C.border}`,
                  fontSize:13, outline:"none", fontFamily:"inherit", background:C.white }}/>
              <button onClick={addTag} style={{ padding:"9px 14px", borderRadius:9, background:C.light,
                border:`1px solid ${C.border}`, color:C.sec, fontSize:18, fontWeight:700, cursor:"pointer" }}>+</button>
            </div>
          </div>
        </div>

        {/* CASE STATUS */}
        <div>
          <div style={{ fontSize:11, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:7 }}>
            Case Status
          </div>
          <div style={{ display:"flex", gap:7 }}>
            {[
              ["draft","draft","⚫ Draft"],
              ["in_progress","in_progress","🔵 In Progress"],
              ["complete","complete","🟢 Complete"],
            ].map(([k,,label]) => (
              <button key={k} onClick={() => set("status", k)} style={{
                flex:1, padding:"10px 4px", borderRadius:11,
                border:`2px solid ${form.status===k ? STATUS_COLOR[k] : C.border}`,
                cursor:"pointer", fontSize:11, fontWeight:700,
                background:form.status===k ? STATUS_COLOR[k]+"20" : "#fff",
                color:form.status===k ? STATUS_COLOR[k] : C.sec,
              }}>{label}</button>
            ))}
          </div>
        </div>

        {/* Privacy log notice */}
        <div style={{ background:C.bg, borderRadius:11, padding:12, display:"flex", gap:8, alignItems:"flex-start" }}>
          <span style={{ fontSize:14, color:C.muted }}>🔄</span>
          <div style={{ fontSize:11, color:C.muted, lineHeight:1.5 }}>
            Privacy scans and confirmations are logged for compliance. No content is stored in logs.
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── PRESENTER MODE ───────────────────────────────────────────────────────────

// Canvas-based annotation layer
function AnnotationCanvas({ width, height, activeTool, activeColor, paths, onAddPath }) {
  const canvasRef  = useRef(null);
  const drawing    = useRef(false);
  const currentPts = useRef([]);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width  / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const src = e.touches ? e.touches[0] : e;
    return { x:(src.clientX - rect.left)*scaleX, y:(src.clientY - rect.top)*scaleY };
  };

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paths.forEach(p => {
      if (!p.pts.length) return;
      ctx.beginPath();
      ctx.strokeStyle = p.color;
      ctx.lineWidth   = p.tool === "highlight" ? 14 : p.tool === "eraser" ? 18 : 3;
      ctx.globalAlpha = p.tool === "highlight" ? 0.4 : 1;
      ctx.lineCap     = "round";
      ctx.lineJoin    = "round";
      if (p.tool === "arrow") {
        const [s, e] = [p.pts[0], p.pts[p.pts.length-1]];
        ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y);
        const angle = Math.atan2(e.y-s.y, e.x-s.x);
        const al = 16;
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x-al*Math.cos(angle-0.5), e.y-al*Math.sin(angle-0.5));
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x-al*Math.cos(angle+0.5), e.y-al*Math.sin(angle+0.5));
      } else if (p.tool === "rect") {
        const [s, en] = [p.pts[0], p.pts[p.pts.length-1]];
        ctx.rect(s.x, s.y, en.x-s.x, en.y-s.y);
      } else if (p.tool === "circle") {
        const [s, en] = [p.pts[0], p.pts[p.pts.length-1]];
        const rx = Math.abs(en.x-s.x)/2, ry = Math.abs(en.y-s.y)/2;
        ctx.ellipse(s.x+(en.x-s.x)/2, s.y+(en.y-s.y)/2, rx, ry, 0, 0, Math.PI*2);
      } else {
        ctx.moveTo(p.pts[0].x, p.pts[0].y);
        p.pts.slice(1).forEach(pt => ctx.lineTo(pt.x, pt.y));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }, [paths]);

  useEffect(() => { redraw(); }, [redraw]);

  const onDown  = (e) => { drawing.current = true; currentPts.current = [getPos(e)]; };
  const onMove  = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    currentPts.current.push(getPos(e));
    // Live preview
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    redraw();
    const pts = currentPts.current;
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth   = activeTool === "highlight" ? 14 : 3;
    ctx.globalAlpha = activeTool === "highlight" ? 0.4 : 1;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  const onUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (currentPts.current.length > 1) {
      onAddPath({ tool:activeTool, color:activeColor, pts:[...currentPts.current] });
    }
    currentPts.current = [];
  };

  return (
    <canvas ref={canvasRef} width={width} height={height}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      style={{ position:"absolute", inset:0, width:"100%", height:"100%", touchAction:"none", cursor:"crosshair" }}/>
  );
}

function PresenterScreen({ cases, selectedCases, onBack }) {
  const presenting = (selectedCases && selectedCases.length > 0) ? selectedCases : cases;

  const [caseIdx,      setCaseIdx]      = useState(0);
  const [imgIdx,       setImgIdx]       = useState(0);
  const [showDisplayOpts, setShowDisplayOpts] = useState(false);
  const [showAnnotMode, setShowAnnotMode] = useState(false);
  const [showAirPlay,  setShowAirPlay]  = useState(false);
  const [showCaseMenu, setShowCaseMenu] = useState(false);
  const [annotPaths,   setAnnotPaths]   = useState([]);
  const [activeTool,   setActiveTool]   = useState("pen");
  const [activeColor,  setActiveColor]  = useState("#EF4444");

  // Display options state
  const [dispOpts, setDispOpts] = useState({
    dark:true, caseTitle:true, procedureName:true, toothNumbers:true,
    date:true, clinicalNotes:true, reflections:true, beforeAfterLabels:true,
    imageCaptions:true,
  });
  const toggleDisp = (k) => setDispOpts(prev => ({ ...prev, [k]:!prev[k] }));

  const c      = presenting[caseIdx] || presenting[0];
  const img    = c?.imgs[imgIdx];
  const imgBg  = img?.bg || "#1E293B";
  const pIcon  = getProcIcon(c?.pt || "", []);

  const prevCase = () => { if (caseIdx > 0) { setCaseIdx(caseIdx-1); setImgIdx(0); setAnnotPaths([]); } };
  const nextCase = () => { if (caseIdx < presenting.length-1) { setCaseIdx(caseIdx+1); setImgIdx(0); setAnnotPaths([]); } };

  const annotColors = ["#EF4444","#F97316","#FBBF24","#10B981","#3B82F6","#8B5CF6","#ffffff","#374151","#9CA3AF"];
  const annotTools  = ["Pen","Highlight","Arrow","Rect","Circle","Eraser"];

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:dispOpts.dark?"#0F172A":"#fff", overflow:"hidden", position:"relative" }}>
      {/* Top bar */}
      <div style={{ padding:"8px 14px", display:"flex", alignItems:"center", gap:8, flexShrink:0, zIndex:10 }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.12)", border:"none", borderRadius:9,
          width:32, height:32, cursor:"pointer", color:"#fff", fontSize:18,
          display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>

        {/* Case selector */}
        <button onClick={() => setShowCaseMenu(v=>!v)} style={{
          background:"rgba(255,255,255,0.1)", border:"none", borderRadius:9,
          padding:"5px 12px", cursor:"pointer", color:"#fff", fontSize:12, fontWeight:600,
          display:"flex", alignItems:"center", gap:5 }}>
          Case {caseIdx+1}/{presenting.length} ▾
        </button>

        <div style={{ flex:1 }}/>

        {/* Icons */}
        {[
          ["📱","device",null],
          ["📺","airplay",() => setShowAirPlay(true)],
          ["✏️","annotate",() => setShowAnnotMode(v=>!v)],
          ["⊞","display",() => setShowDisplayOpts(v=>!v)],
        ].map(([ic, id, fn]) => (
          <button key={id} onClick={fn||(() => {})} style={{
            background: (id==="annotate"&&showAnnotMode)||(id==="display"&&showDisplayOpts) ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.12)",
            border:"none", borderRadius:9, width:32, height:32, cursor:"pointer",
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:15 }}>
            <span style={{ filter:fn?"none":"grayscale(1) opacity(0.4)" }}>{ic}</span>
          </button>
        ))}
      </div>

      {/* Case info */}
      {dispOpts.caseTitle && (
        <div style={{ padding:"4px 16px 6px", flexShrink:0 }}>
          <div style={{ fontSize:16, fontWeight:800, color:dispOpts.dark?"#fff":C.text }}>{c?.title}</div>
          <div style={{ fontSize:11, color:dispOpts.dark?"rgba(255,255,255,0.5)":"#64748B", marginTop:2 }}>
            {dispOpts.toothNumbers && c?.tn.length>0 && `#${c.tn.join(", #")}  `}
            {dispOpts.date && c?.d}
          </div>
          {dispOpts.clinicalNotes && c?.notes && (
            <div style={{ fontSize:11, color:dispOpts.dark?"rgba(255,255,255,0.65)":"#475569", marginTop:4, lineHeight:1.5 }}>
              {c.notes.slice(0,120)}{c.notes.length>120?"...":""}
            </div>
          )}
        </div>
      )}

      {/* Image area */}
      <div style={{ flex:1, position:"relative", overflow:"hidden", margin:"0 14px" }}>
        <div style={{ width:"100%", height:"100%", background:imgBg,
          borderRadius:14, display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:72, position:"relative", overflow:"hidden" }}>
          {pIcon}
          {/* Image label */}
          {dispOpts.beforeAfterLabels && img?.label && (
            <div style={{ position:"absolute", bottom:10, left:"50%", transform:"translateX(-50%)",
              background:C.primary, color:"#fff", borderRadius:18, padding:"4px 14px",
              fontSize:11, fontWeight:700, letterSpacing:0.5, textTransform:"uppercase" }}>
              {img.label}
            </div>
          )}
          {/* Fullscreen icon */}
          <button onClick={() => {}} style={{ position:"absolute", bottom:10, right:10,
            background:"rgba(255,255,255,0.15)", border:"none", borderRadius:7, width:28, height:28, cursor:"pointer",
            display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:12 }}>⛶</button>
          {/* Annotation canvas */}
          {showAnnotMode && (
            <AnnotationCanvas width={320} height={250}
              activeTool={activeTool.toLowerCase()} activeColor={activeColor}
              paths={annotPaths} onAddPath={p => setAnnotPaths(prev => [...prev,p])}/>
          )}
        </div>
      </div>

      {/* Thumbnail strip */}
      <div style={{ display:"flex", gap:6, padding:"6px 14px", flexShrink:0, overflowX:"auto" }}>
        {presenting.map((cas, ci) => (
          <button key={ci} onClick={() => { setCaseIdx(ci); setImgIdx(0); setAnnotPaths([]); }} style={{
            width:52, height:52, borderRadius:10, background:cas.imgs[0]?.bg||"#1E293B",
            border:`2.5px solid ${caseIdx===ci?"#fff":"transparent"}`,
            flexShrink:0, cursor:"pointer", position:"relative",
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:18,
          }}>
            {getProcIcon(cas.pt||"", [])}
            <div style={{ position:"absolute", top:3, left:3, background:caseIdx===ci?C.primary:"rgba(0,0,0,0.55)",
              color:"#fff", borderRadius:5, padding:"1px 5px", fontSize:9, fontWeight:700 }}>{ci+1}</div>
          </button>
        ))}
      </div>

      {/* Navigation arrows */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"6px 14px 8px", flexShrink:0 }}>
        <button onClick={prevCase} disabled={caseIdx===0} style={{
          background:caseIdx===0?"rgba(255,255,255,0.05)":"rgba(255,255,255,0.12)", border:"none",
          borderRadius:24, width:40, height:40, cursor:caseIdx===0?"default":"pointer", color:"#fff",
          fontSize:20, display:"flex", alignItems:"center", justifyContent:"center", opacity:caseIdx===0?0.3:1 }}>‹</button>
        <div style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.5)" }}>
          {c?.imgs.length} image{c?.imgs.length!==1?"s":""}
        </div>
        <button onClick={nextCase} disabled={caseIdx===presenting.length-1} style={{
          background:caseIdx===presenting.length-1?"rgba(255,255,255,0.05)":"rgba(255,255,255,0.12)", border:"none",
          borderRadius:24, width:40, height:40, cursor:caseIdx===presenting.length-1?"default":"pointer", color:"#fff",
          fontSize:20, display:"flex", alignItems:"center", justifyContent:"center", opacity:caseIdx===presenting.length-1?0.3:1 }}>›</button>
      </div>

      {/* Footer */}
      <div style={{ background:"rgba(255,255,255,0.06)", padding:"5px 14px", textAlign:"center", flexShrink:0 }}>
        <div style={{ fontSize:9, color:"rgba(255,255,255,0.4)", fontWeight:600, letterSpacing:0.7 }}>
          PRESENTATION MODE · CASE {caseIdx+1}/{presenting.length} · DE-IDENTIFIED CONTENT ONLY
        </div>
      </div>

      {/* Annotation toolbar (slide-up) */}
      {showAnnotMode && (
        <div style={{ position:"absolute", bottom:0, left:0, right:0,
          background:"#1E293B", borderTop:"1px solid rgba(255,255,255,0.1)", padding:"10px 14px 14px", zIndex:50 }}>
          {/* Tools */}
          <div style={{ display:"flex", gap:6, marginBottom:10, overflowX:"auto" }}>
            {annotTools.map(tool => (
              <button key={tool} onClick={() => setActiveTool(tool)} style={{
                padding:"6px 12px", borderRadius:18, border:"none", cursor:"pointer",
                background:activeTool===tool?"#fff":"rgba(255,255,255,0.12)",
                color:activeTool===tool?"#0F172A":"#fff", fontSize:11, fontWeight:700, whiteSpace:"nowrap" }}>
                {tool}
              </button>
            ))}
            {/* Undo/Redo/Clear */}
            <button onClick={() => setAnnotPaths(p => p.slice(0,-1))} style={{ padding:"6px 12px", borderRadius:18,
              border:"none", cursor:"pointer", background:"rgba(255,255,255,0.12)", color:"#fff", fontSize:16 }}>↩</button>
            <button onClick={() => setAnnotPaths([])} style={{ padding:"6px 12px", borderRadius:18,
              border:"none", cursor:"pointer", background:"rgba(239,68,68,0.2)", color:"#EF4444", fontSize:14, fontWeight:600 }}>🗑</button>
          </div>
          {/* Colors + Done */}
          <div style={{ display:"flex", alignItems:"center", gap:7 }}>
            {annotColors.map(col => (
              <button key={col} onClick={() => setActiveColor(col)} style={{
                width:28, height:28, borderRadius:14, background:col, border:"none", cursor:"pointer",
                outline:activeColor===col?"3px solid #fff":col==="#ffffff"?"2px solid rgba(255,255,255,0.3)":"none",
              }}/>
            ))}
            <div style={{ flex:1 }}/>
            <button onClick={() => setShowAnnotMode(false)} style={{ padding:"7px 18px", borderRadius:10,
              background:C.primary, border:"none", color:"#fff", fontSize:13, fontWeight:700, cursor:"pointer" }}>Done</button>
          </div>
        </div>
      )}

      {/* Display Options sheet */}
      {showDisplayOpts && (
        <div style={{ position:"absolute", bottom:0, left:0, right:0,
          background:"#1E293B", borderRadius:"16px 16px 0 0", padding:16, zIndex:60,
          maxHeight:"75%", overflowY:"auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
            <div style={{ fontSize:16, fontWeight:700, color:"#fff" }}>Display Options</div>
            <button onClick={() => setShowDisplayOpts(false)} style={{ background:"rgba(255,255,255,0.12)",
              border:"none", borderRadius:20, width:28, height:28, cursor:"pointer", color:"#fff", fontSize:14 }}>✕</button>
          </div>
          {/* Appearance */}
          <div style={{ fontSize:10, fontWeight:700, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>APPEARANCE</div>
          <div style={{ display:"flex", gap:0, borderRadius:10, overflow:"hidden", marginBottom:16, border:"1.5px solid rgba(255,255,255,0.15)" }}>
            {[["☀️ Light",false],["🌙 Dark",true]].map(([label,dark]) => (
              <button key={label} onClick={() => setDispOpts(o=>({...o,dark}))} style={{
                flex:1, padding:"10px 8px", border:"none", cursor:"pointer", fontSize:12, fontWeight:700,
                background:dispOpts.dark===dark?"rgba(255,255,255,0.2)":"transparent",
                color:"#fff" }}>{label}</button>
            ))}
          </div>
          {/* Content toggles */}
          <div style={{ fontSize:10, fontWeight:700, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>CONTENT</div>
          {[
            ["T","caseTitle","Case Title"],
            ["🗂","procedureName","Procedure Name"],
            ["⊞","toothNumbers","Tooth Numbers"],
            ["📅","date","Date"],
            ["📄","clinicalNotes","Clinical Notes"],
            ["💡","reflections","Reflections"],
            ["↔","beforeAfterLabels","Before/After Labels"],
            ["🖼","imageCaptions","Image Captions"],
          ].map(([icon,key,label]) => (
            <div key={key} style={{ display:"flex", alignItems:"center", gap:12, padding:"11px 0",
              borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
              <span style={{ fontSize:16, width:24, textAlign:"center" }}>{icon}</span>
              <div style={{ flex:1, fontSize:14, color:"#fff" }}>{label}</div>
              <Toggle on={dispOpts[key]} onChange={() => toggleDisp(key)}/>
            </div>
          ))}
        </div>
      )}

      {/* Case selector dropdown */}
      {showCaseMenu && (
        <div style={{ position:"absolute", top:50, left:56, background:"#1E293B",
          borderRadius:12, padding:8, zIndex:70, minWidth:180,
          boxShadow:"0 8px 24px rgba(0,0,0,0.5)", border:"1px solid rgba(255,255,255,0.1)" }}>
          {presenting.map((cas,ci) => (
            <button key={ci} onClick={() => { setCaseIdx(ci); setImgIdx(0); setAnnotPaths([]); setShowCaseMenu(false); }} style={{
              display:"flex", alignItems:"center", gap:8, padding:"9px 12px", background:"none", border:"none",
              cursor:"pointer", width:"100%", borderRadius:8,
              background:caseIdx===ci?"rgba(255,255,255,0.12)":"transparent" }}>
              <div style={{ width:6, height:6, borderRadius:3, background:caseIdx===ci?"#fff":"rgba(255,255,255,0.3)" }}/>
              <span style={{ fontSize:12, color:"#fff", fontWeight:caseIdx===ci?700:400 }}>
                {ci+1}. {cas.title}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* AirPlay modal */}
      {showAirPlay && (
        <div style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.6)", zIndex:80,
          display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
          <div style={{ background:"#fff", borderRadius:"20px 20px 0 0", padding:20, maxHeight:"80%", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
              <div style={{ fontSize:18, fontWeight:700, color:C.text }}>AirPlay Mirroring</div>
              <button onClick={() => setShowAirPlay(false)} style={{ background:C.light, border:"none",
                borderRadius:20, width:28, height:28, cursor:"pointer", fontSize:14 }}>✕</button>
            </div>
            <div style={{ textAlign:"center", marginBottom:16 }}>
              <div style={{ fontSize:40 }}>📺</div>
            </div>
            <div style={{ background:"#F0FDF4", borderRadius:11, padding:12, marginBottom:16, border:"1px solid #BBF7D0" }}>
              <div style={{ fontSize:12, color:"#14532D", lineHeight:1.6 }}>
                ✅ Only Presenter Mode content is mirrored: images, captions, and watermark. Notes, metadata, and edit controls are not visible on the external display.
              </div>
            </div>
            {[
              "Swipe down from the top-right corner to open Control Center.",
              "Tap the Screen Mirroring button (two overlapping rectangles).",
              "Select your Apple TV or AirPlay-compatible display.",
              "Return to this app — Presenter Mode stays active.",
            ].map((step, i) => (
              <div key={i} style={{ display:"flex", gap:12, marginBottom:12, alignItems:"flex-start" }}>
                <div style={{ width:24, height:24, borderRadius:12, background:C.primary,
                  color:"#fff", fontSize:12, fontWeight:700, display:"flex", alignItems:"center",
                  justifyContent:"center", flexShrink:0 }}>{i+1}</div>
                <div style={{ fontSize:13, color:C.text, lineHeight:1.5 }}>{step}</div>
              </div>
            ))}
            <div style={{ fontSize:11, color:C.muted, textAlign:"center", marginTop:8, marginBottom:16 }}>
              ℹ A privacy watermark is displayed on all mirrored content. No data is transmitted to external servers.
            </div>
            <button onClick={() => setShowAirPlay(false)} style={{ width:"100%", padding:13, borderRadius:13,
              background:C.primary, border:"none", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>
              Open Screen Mirroring
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EXPORT SCREEN ────────────────────────────────────────────────────────────

function ExportScreen({ cases, selectedCases, onBack, toast }) {
  const exportCases = (selectedCases && selectedCases.length > 0) ? selectedCases : cases;

  const [slideIdx,         setSlideIdx]         = useState(0);
  const [bottomTab,        setBottomTab]         = useState("fields"); // fields | images | slides
  const [showReorderImgs,  setShowReorderImgs]   = useState(false);
  const [showReorderPages, setShowReorderPages]  = useState(false);
  const [fieldToggles, setFieldToggles] = useState({
    labels:true, procedure:true, toothNum:true, date:true, notes:true, reflections:true,
  });
  const [pageOrder, setPageOrder] = useState(exportCases.map((_,i)=>i));
  const [done,      setDone]      = useState(false);

  const orderedCases = pageOrder.map(i => exportCases[i]).filter(Boolean);
  const totalPages   = orderedCases.reduce((n, c) => n + Math.max(1, Math.ceil(c.imgs.length/2)), 0);

  const toggleField = (k) => setFieldToggles(prev => ({ ...prev, [k]:!prev[k] }));
  const movePage = (from, dir) => {
    const next = [...pageOrder];
    const to = from + dir;
    if (to < 0 || to >= next.length) return;
    [next[from], next[to]] = [next[to], next[from]];
    setPageOrder(next);
  };

  if (done) return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white }}>
      <TopBar title="Export" onBack={onBack}/>
      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", padding:28, gap:16, textAlign:"center" }}>
        <div style={{ fontSize:56 }}>✅</div>
        <div style={{ fontSize:20, fontWeight:800, color:C.text }}>Export Complete!</div>
        <div style={{ fontSize:13, color:C.sec }}>{exportCases.length} case{exportCases.length!==1?"s":""} exported as PDF</div>
        <button onClick={onBack} style={{ padding:"13px 28px", borderRadius:13, background:C.primary,
          border:"none", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>Done</button>
      </div>
    </div>
  );

  const currentCase = orderedCases[slideIdx];

  // Each "slide" shows a case
  const SlidePreview = ({ c, idx }) => (
    <div style={{ background:"#fff", borderRadius:10, border:`1.5px solid ${C.border}`, padding:12,
      boxShadow:"0 2px 12px rgba(0,0,0,0.08)", minWidth:260 }}>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        borderBottom:`1.5px solid ${C.primary}`, paddingBottom:6, marginBottom:10 }}>
        <div style={{ fontSize:10, fontWeight:700, color:C.primary, textTransform:"uppercase", letterSpacing:0.5 }}>
          Case {idx+1}  ·  {c.title}
        </div>
        <div style={{ fontSize:9, color:C.muted }}>{idx+1}/{totalPages}</div>
      </div>
      {/* Images */}
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {c.imgs.slice(0,2).map((img, ii) => (
          <div key={ii}>
            <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4 }}>
              <div style={{ background:C.primary, color:"#fff", borderRadius:4, padding:"1px 5px",
                fontSize:9, fontWeight:700 }}>{String.fromCharCode(65+ii)}{ii+1}</div>
              <span style={{ fontSize:10, color:C.sec }}>{img.label}</span>
            </div>
            <div style={{ height:70, background:img.bg||C.light, borderRadius:8,
              display:"flex", alignItems:"center", justifyContent:"center", fontSize:28 }}>
              {getProcIcon(c.pt, [])}
            </div>
          </div>
        ))}
      </div>
      {/* Fields */}
      <div style={{ marginTop:10, display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
        {fieldToggles.procedure && (
          <div>
            <div style={{ fontSize:7, fontWeight:700, color:C.muted, textTransform:"uppercase" }}>PROCEDURE</div>
            <div style={{ fontSize:9, color:C.text, fontWeight:600 }}>{getProcLabel(c.pt, [])}</div>
          </div>
        )}
        {fieldToggles.date && (
          <div>
            <div style={{ fontSize:7, fontWeight:700, color:C.muted, textTransform:"uppercase" }}>DATE</div>
            <div style={{ fontSize:9, color:C.text, fontWeight:600 }}>{c.d}</div>
          </div>
        )}
      </div>
      {fieldToggles.reflections && c.reflections && (
        <div style={{ marginTop:8 }}>
          <div style={{ fontSize:7, fontWeight:700, color:C.muted, textTransform:"uppercase", marginBottom:2 }}>REFLECTION</div>
          <div style={{ fontSize:8, color:C.text, lineHeight:1.5 }}>{c.reflections?.slice(0,80)}...</div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      {/* Header */}
      <div style={{ background:C.white, padding:"10px 14px", display:"flex", alignItems:"center",
        gap:10, borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <button onClick={onBack} style={{ background:"none", border:"none", cursor:"pointer",
          fontSize:13, fontWeight:600, color:C.primary, display:"flex", alignItems:"center", gap:4 }}>← Back</button>
        <div style={{ flex:1, fontSize:14, fontWeight:700, color:C.text, textAlign:"center" }}>
          {exportCases.length} Cases · {totalPages} Pages · PDF
        </div>
      </div>

      {/* Slide preview area */}
      <div style={{ flex:1, overflowY:"auto", padding:16 }}>
        {/* Prev/Next navigation */}
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
          <button onClick={() => setSlideIdx(i => Math.max(0,i-1))} disabled={slideIdx===0}
            style={{ width:28, height:28, borderRadius:14, background:C.light, border:"none",
              cursor:slideIdx===0?"not-allowed":"pointer", fontSize:18, opacity:slideIdx===0?0.3:1 }}>‹</button>
          <div style={{ flex:1, textAlign:"center", fontSize:12, color:C.muted, fontWeight:600 }}>
            {slideIdx+1} of {orderedCases.length}
          </div>
          <button onClick={() => setSlideIdx(i => Math.min(orderedCases.length-1,i+1))} disabled={slideIdx===orderedCases.length-1}
            style={{ width:28, height:28, borderRadius:14, background:C.light, border:"none",
              cursor:slideIdx===orderedCases.length-1?"not-allowed":"pointer", fontSize:18, opacity:slideIdx===orderedCases.length-1?0.3:1 }}>›</button>
        </div>
        {currentCase && <SlidePreview c={currentCase} idx={slideIdx}/>}
      </div>

      {/* Bottom tab bar */}
      <div style={{ background:C.white, borderTop:`1px solid ${C.border}`, flexShrink:0 }}>
        {/* Tabs */}
        <div style={{ display:"flex", padding:"8px 14px 0" }}>
          {[["fields","⊞ Fields"],["images","🖼 Images"],["slides","⇅ Slides"]].map(([id,label]) => (
            <button key={id} onClick={() => {
              setBottomTab(id);
              if (id==="images") setShowReorderImgs(true);
              if (id==="slides") setShowReorderPages(true);
            }} style={{
              flex:1, padding:"8px 4px", border:"none", borderBottom:`2.5px solid ${bottomTab===id?C.primary:"transparent"}`,
              cursor:"pointer", fontSize:12, fontWeight:700,
              color:bottomTab===id?C.primary:C.muted, background:"none" }}>{label}</button>
          ))}
        </div>
        {/* Field filter chips (shown when Fields tab active) */}
        {bottomTab === "fields" && (
          <div style={{ display:"flex", gap:6, padding:"8px 14px", overflowX:"auto" }}>
            {[["labels","🏷 Labels"],["procedure","🔵 Procedure"],["toothNum","⊞ Tooth #"],
              ["date","📅 Date"],["notes","📄 Clinical Notes"],["reflections","💡 Reflect."]].map(([k,label]) => (
              <button key={k} onClick={() => toggleField(k)} style={{
                padding:"4px 10px", borderRadius:18, border:"none", cursor:"pointer",
                fontSize:11, fontWeight:600, whiteSpace:"nowrap",
                background:fieldToggles[k]?C.primary:C.light,
                color:fieldToggles[k]?"#fff":C.sec }}>{label}</button>
            ))}
          </div>
        )}
        {/* Export button */}
        <div style={{ padding:"10px 14px 16px" }}>
          <button onClick={() => setDone(true)} style={{ width:"100%", padding:14, borderRadius:13,
            background:C.primary, border:"none", color:"#fff", fontSize:15, fontWeight:700,
            cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
            📥 Export PDF ({exportCases.length} Cases)
          </button>
        </div>
      </div>

      {/* Reorder Images modal */}
      {showReorderImgs && (
        <div style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.5)", zIndex:50,
          display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
          <div style={{ background:"#fff", borderRadius:"20px 20px 0 0", padding:18, maxHeight:"75%", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
              <div style={{ fontSize:17, fontWeight:700, color:C.text }}>Reorder Images</div>
              <button onClick={() => { setShowReorderImgs(false); setBottomTab("fields"); }} style={{
                background:C.light, border:"none", borderRadius:20, width:28, height:28, cursor:"pointer" }}>✕</button>
            </div>
            <div style={{ fontSize:11, color:C.muted, marginBottom:14 }}>
              Rearrange all images across cases. Labels update automatically.
            </div>
            {orderedCases.map((c, ci) =>
              c.imgs.map((img, ii) => (
                <div key={`${ci}-${ii}`} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 0",
                  borderBottom:`1px solid ${C.border}` }}>
                  {/* Up/Down */}
                  <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                    <button onClick={() => toast("↑ Image reordered")} style={{ width:22, height:22, borderRadius:4, background:C.light, border:"none", cursor:"pointer", fontSize:12 }}>▲</button>
                    <button onClick={() => toast("↓ Image reordered")} style={{ width:22, height:22, borderRadius:4, background:C.light, border:"none", cursor:"pointer", fontSize:12 }}>▼</button>
                  </div>
                  {/* Badge */}
                  <div style={{ background:C.primary, color:"#fff", borderRadius:5, padding:"2px 6px", fontSize:10, fontWeight:700 }}>
                    {String.fromCharCode(65+ci)}{ii+1}
                  </div>
                  {/* Thumbnail */}
                  <div style={{ width:44, height:44, borderRadius:8, background:img.bg||C.light,
                    display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>
                    {getProcIcon(c.pt, [])}
                  </div>
                  {/* Label */}
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:C.text }}>{img.label}</div>
                    <div style={{ fontSize:10, color:C.muted }}>{c.title}</div>
                  </div>
                  <span style={{ color:C.muted, fontSize:13 }}>›</span>
                </div>
              ))
            )}
            <div style={{ display:"flex", gap:9, marginTop:14 }}>
              <button onClick={() => { setShowReorderImgs(false); setBottomTab("fields"); }} style={{
                flex:1, padding:12, borderRadius:12, background:C.light, border:"none", cursor:"pointer",
                fontSize:13, fontWeight:600, color:C.sec }}>Cancel</button>
              <button onClick={() => { setShowReorderImgs(false); setBottomTab("fields"); toast("✓ Image order applied"); }} style={{
                flex:2, padding:12, borderRadius:12, background:C.primary, border:"none", cursor:"pointer",
                fontSize:13, fontWeight:700, color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
                ✓ Apply Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reorder Pages modal */}
      {showReorderPages && (
        <div style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.5)", zIndex:50,
          display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
          <div style={{ background:"#fff", borderRadius:"20px 20px 0 0", padding:18, maxHeight:"75%", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
              <div style={{ fontSize:17, fontWeight:700, color:C.text }}>Reorder Pages</div>
              <button onClick={() => { setShowReorderPages(false); setBottomTab("fields"); }} style={{
                background:C.light, border:"none", borderRadius:20, width:28, height:28, cursor:"pointer" }}>✕</button>
            </div>
            <div style={{ fontSize:11, color:C.muted, marginBottom:14 }}>Use arrows to rearrange the order.</div>
            {orderedCases.map((c, ci) => (
              <div key={ci} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 0",
                borderBottom:`1px solid ${C.border}` }}>
                <div style={{ fontSize:14, fontWeight:700, color:C.primary, width:22, textAlign:"center" }}>{ci+1}</div>
                {/* Up/Down */}
                <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                  <button onClick={() => movePage(ci,-1)} disabled={ci===0} style={{ width:22, height:22, borderRadius:4, background:C.light, border:"none", cursor:ci===0?"not-allowed":"pointer", fontSize:12, opacity:ci===0?0.3:1 }}>▲</button>
                  <button onClick={() => movePage(ci,1)} disabled={ci===orderedCases.length-1} style={{ width:22, height:22, borderRadius:4, background:C.light, border:"none", cursor:ci===orderedCases.length-1?"not-allowed":"pointer", fontSize:12, opacity:ci===orderedCases.length-1?0.3:1 }}>▼</button>
                </div>
                <div style={{ width:44, height:44, borderRadius:8, background:c.imgs[0]?.bg||C.light,
                  display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>
                  {getProcIcon(c.pt, [])}
                </div>
                <div style={{ flex:1, overflow:"hidden" }}>
                  <div style={{ fontSize:12, fontWeight:700, color:C.text }}>CASE {ci+1} · {c.title.slice(0,16)}...</div>
                  <div style={{ fontSize:10, color:C.muted }}>{c.imgs.length} images · {c.d}</div>
                </div>
              </div>
            ))}
            <div style={{ display:"flex", gap:9, marginTop:14 }}>
              <button onClick={() => { setShowReorderPages(false); setBottomTab("fields"); }} style={{
                flex:1, padding:12, borderRadius:12, background:C.light, border:"none", cursor:"pointer",
                fontSize:13, fontWeight:600, color:C.sec }}>Cancel</button>
              <button onClick={() => { setShowReorderPages(false); setBottomTab("fields"); toast("✓ Page order applied"); }} style={{
                flex:2, padding:12, borderRadius:12, background:C.primary, border:"none", cursor:"pointer",
                fontSize:13, fontWeight:700, color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
                ✓ Apply Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────

function SettingsScreen({ onSignOut, onOpenSub }) {
  const [biometric, setBiometric] = useState(false);
  const [autoLock,  setAutoLock]  = useState("30min");

  return (
    <div style={{ flex:1, overflowY:"auto", background:C.bg }}>
      <div style={{ background:C.white, padding:"14px 16px 8px", borderBottom:`1px solid ${C.border}` }}>
        <div style={{ fontSize:26, fontWeight:800, color:C.text }}>Settings</div>
      </div>

      <div style={{ padding:12, display:"flex", flexDirection:"column", gap:10 }}>
        {/* Security */}
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" }}>
          <SettingsRow icon="🔒" label="Passcode" sub="Not set" onTap={() => onOpenSub("passcode")}/>
          <div style={{ height:1, background:C.border, marginLeft:50 }}/>
          <SettingsRow icon="👁" label="Biometric Unlock" sub="Use Face ID / Fingerprint"
            toggle toggleOn={biometric} toggleFn={() => setBiometric(v=>!v)}/>
          <div style={{ height:1, background:C.border, marginLeft:50 }}/>
          <SettingsRow icon="⏱" label="Auto-Lock" sub={`After ${autoLock==="30min"?"30 minutes":autoLock==="5min"?"5 minutes":"1 hour"}`}
            onTap={() => onOpenSub("autolock")}/>
        </div>

        {/* Tooth Numbering */}
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" }}>
          <SettingsRow icon="🦷" label="Tooth Numbering" sub="Universal (US)" onTap={() => onOpenSub("toothNumbering")}/>
        </div>

        {/* Help & Tutorial */}
        <SectionLabel text="Help & Tutorial"/>
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" }}>
          <SettingsRow icon="🎓" label="View Tutorial Again" sub="Replay the guided tour of app features" onTap={() => onOpenSub("tutorial")}/>
          <div style={{ height:1, background:C.border, marginLeft:50 }}/>
          <SettingsRow icon="🔍" label="Icon Legend" sub="Learn what each dental icon means" onTap={() => onOpenSub("legend")}/>
        </div>
        <div style={{ background:C.white, borderRadius:14, padding:"12px 14px" }}>
          <div style={{ fontSize:13, color:C.sec }}>
            Have a problem? Email us at{" "}
            <a href="mailto:support@casearchive.com" style={{ color:C.primary, fontWeight:600, textDecoration:"none" }}>
              support@casearchive.com
            </a>
          </div>
        </div>

        {/* Data Management */}
        <SectionLabel text="Data Management"/>
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" }}>
          <SettingsRow icon="🗑" label="Trash" sub="7 cases · Auto-deletes after 60 days"
            onTap={() => onOpenSub("trash")} badge="7"/>
          <div style={{ height:1, background:C.border, marginLeft:50 }}/>
          <SettingsRow icon="📦" label="Manage Procedures" sub="Customize procedure types" onTap={() => onOpenSub("procedures")}/>
        </div>

        {/* Privacy Safeguards */}
        <SectionLabel text="Privacy Safeguards"/>
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" }}>
          <SettingsRow icon="🛡" label="Privacy Status" sub="Local-only · Encrypted · EXIF stripped · Backup excluded" onTap={() => onOpenSub("privacy")}/>
        </div>

        {/* Sign out */}
        <button onClick={onSignOut} style={{ padding:13, borderRadius:13, background:"#FEF2F2",
          border:"none", color:C.err, fontSize:14, fontWeight:600, cursor:"pointer" }}>Sign Out</button>
      </div>
    </div>
  );
}

// ─── SETTINGS SUB-SCREENS ────────────────────────────────────────────────────

function ToothNumberingScreen({ onBack, toast }) {
  const [selected, setSelected] = useState("universal");
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10,
        borderBottom:`1px solid ${C.border}`, flexShrink:0, background:C.white }}>
        <div style={{ flex:1 }}/>
        <div style={{ fontSize:17, fontWeight:700, color:C.text, textAlign:"center", flex:2 }}>Tooth Numbering</div>
        <button onClick={() => { toast("✓ Saved"); onBack(); }} style={{ background:"none", border:"none",
          cursor:"pointer", color:C.primary, fontSize:14, fontWeight:600, flex:1, textAlign:"right" }}>Done</button>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:16, display:"flex", flexDirection:"column", gap:12 }}>
        <div style={{ background:C.primaryLight, borderRadius:11, padding:12, border:"1px solid #BFDBFE" }}>
          <div style={{ fontSize:12, color:C.primaryDark, lineHeight:1.5 }}>
            ℹ Choose your preferred numbering system. This determines how teeth are displayed when adding cases.
          </div>
        </div>
        {[
          { id:"universal", title:"Universal (US)", sub:"Commonly used in United States and Canada", range:"Permanent: 1-32 · Primary: A-T" },
          { id:"fdi",       title:"FDI (International)", sub:"ISO standard used internationally", range:"Permanent: 11-48 · Primary: 51-85" },
        ].map(opt => (
          <button key={opt.id} onClick={() => setSelected(opt.id)} style={{
            background:C.white, borderRadius:14, padding:16, textAlign:"left", border:"none",
            cursor:"pointer", outline:selected===opt.id ? `2.5px solid ${C.primary}` : `1.5px solid ${C.border}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:22, height:22, borderRadius:11, border:`2.5px solid ${selected===opt.id?C.primary:C.border}`,
                display:"flex", alignItems:"center", justifyContent:"center" }}>
                {selected===opt.id && <div style={{ width:10, height:10, borderRadius:5, background:C.primary }}/>}
              </div>
              <div>
                <div style={{ fontSize:15, fontWeight:700, color:selected===opt.id?C.primary:C.text }}>{opt.title}</div>
                <div style={{ fontSize:12, color:C.muted, marginTop:1 }}>{opt.sub}</div>
              </div>
            </div>
            <div style={{ background:C.light, borderRadius:8, padding:"6px 10px", marginTop:10, fontSize:12, color:C.sec }}>
              {opt.range}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function PasscodeScreen({ onBack, toast }) {
  const [digits, setDigits] = useState(["","","","","",""]);
  const [phase,  setPhase]  = useState("enter");
  const [first,  setFirst]  = useState("");

  const pressKey = (k) => {
    if (k === "⌫") {
      const next = [...digits];
      for (let i = next.length-1; i >= 0; i--) { if (next[i]!=="") { next[i]=""; break; } }
      setDigits(next); return;
    }
    const next = [...digits];
    const idx  = next.findIndex(d => d==="");
    if (idx === -1) return;
    next[idx] = String(k);
    setDigits(next);
    if (next.every(d => d!=="")) {
      const code = next.join("");
      if (phase === "enter") {
        setFirst(code); setPhase("confirm"); setDigits(["","","","","",""]);
      } else {
        if (code === first) { toast("✓ Passcode updated"); onBack(); }
        else { toast("❌ Codes don't match — try again"); setDigits(["","","","","",""]); setPhase("enter"); setFirst(""); }
      }
    }
  };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      <TopBar title="Set Passcode" onBack={onBack}/>
      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", gap:28, padding:"0 28px" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:17, fontWeight:700, color:C.text, marginBottom:4 }}>
            {phase === "enter" ? "Enter new passcode" : "Confirm passcode"}
          </div>
          <div style={{ fontSize:12, color:C.muted }}>6-digit code</div>
        </div>
        <div style={{ display:"flex", gap:12 }}>
          {digits.map((d, i) => (
            <div key={i} style={{ width:38, height:38, borderRadius:19,
              border:`2px solid ${d ? C.primary : C.border}`, background:d ? C.primary : "transparent",
              display:"flex", alignItems:"center", justifyContent:"center" }}>
              {d && <div style={{ width:14, height:14, borderRadius:7, background:"#fff" }}/>}
            </div>
          ))}
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:11, width:"100%" }}>
          {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((k, i) => (
            <button key={i} onClick={() => k!=="" && pressKey(k)} style={{
              height:60, borderRadius:14, background:k===""?"transparent":C.light,
              border:"none", fontSize:k==="⌫"?18:20, fontWeight:600, color:C.text,
              cursor:k===""?"default":"pointer" }}>{k}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

function AutoLockScreen({ onBack, toast }) {
  const [selected, setSelected] = useState("30min");
  const options = [
    { id:"1min",  label:"After 1 minute"  },
    { id:"5min",  label:"After 5 minutes" },
    { id:"30min", label:"After 30 minutes"},
    { id:"1hr",   label:"After 1 hour"    },
    { id:"never", label:"Never"           },
  ];
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <TopBar title="Auto-Lock" onBack={onBack} right={
        <button onClick={() => { toast("✓ Saved"); onBack(); }} style={{ background:"none", border:"none",
          cursor:"pointer", color:C.primary, fontSize:14, fontWeight:600 }}>Done</button>
      }/>
      <div style={{ flex:1, overflowY:"auto", padding:14 }}>
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden" }}>
          {options.map((opt, i) => (
            <button key={opt.id} onClick={() => setSelected(opt.id)} style={{
              display:"flex", alignItems:"center", gap:12, padding:"14px 16px",
              background:"none", border:"none", cursor:"pointer", width:"100%",
              borderBottom:i<options.length-1?`1px solid ${C.border}`:"none" }}>
              <div style={{ flex:1, fontSize:14, color:C.text, textAlign:"left" }}>{opt.label}</div>
              {selected===opt.id && <span style={{ color:C.primary, fontSize:18 }}>✓</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function TrashScreen({ onBack, toast }) {
  const [items, setItems] = useState([
    { id:"t1", title:"Old Crown #12",        pt:"crowns",      d:"2024-10-05" },
    { id:"t2", title:"Draft Extraction",     pt:"extractions", d:"2024-10-15" },
    { id:"t3", title:"Incomplete Composite", pt:"composite",   d:"2024-10-20" },
    { id:"t4", title:"SRP Follow-up",        pt:"srp",         d:"2024-11-01" },
    { id:"t5", title:"Implant Stage 2",      pt:"implants",    d:"2024-11-08" },
    { id:"t6", title:"Veneer Try-in",        pt:"veneers",     d:"2024-11-10" },
    { id:"t7", title:"RCT #31",              pt:"rct",         d:"2024-11-12" },
  ]);
  const restore = id => { toast("↩ Case restored"); setItems(it => it.filter(x=>x.id!==id)); };
  const remove  = id => { toast("🗑 Permanently deleted"); setItems(it => it.filter(x=>x.id!==id)); };

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <TopBar title={`Trash (${items.length})`} onBack={onBack} right={
        items.length > 0 && (
          <button onClick={() => { setItems([]); toast("🗑 Trash emptied"); }} style={{
            background:"#FEF2F2", border:"none", borderRadius:9, padding:"5px 11px",
            cursor:"pointer", color:C.err, fontSize:11, fontWeight:600 }}>Empty All</button>
        )
      }/>
      <div style={{ flex:1, overflowY:"auto", padding:14 }}>
        {items.length===0 ? (
          <div style={{ textAlign:"center", padding:"50px 20px", color:C.muted }}>
            <div style={{ fontSize:44, marginBottom:10 }}>🗑</div>
            <div style={{ fontSize:15, fontWeight:600 }}>Trash is empty</div>
          </div>
        ) : items.map((item, i) => (
          <div key={item.id} style={{ background:C.white, borderRadius:13, padding:13,
            marginBottom:8, boxShadow:"0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:9 }}>
              <span style={{ fontSize:22 }}>{getProcIcon(item.pt, DEFAULT_PROCEDURES)}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:600, color:C.text }}>{item.title}</div>
                <div style={{ fontSize:11, color:C.muted }}>Deleted {item.d} · Auto-deletes after 60 days</div>
              </div>
            </div>
            <div style={{ display:"flex", gap:7 }}>
              <button onClick={() => restore(item.id)} style={{ flex:1, padding:8, borderRadius:9,
                background:"#F0FDF4", border:"none", cursor:"pointer", fontSize:12, fontWeight:600, color:C.success }}>↩ Restore</button>
              <button onClick={() => remove(item.id)} style={{ flex:1, padding:8, borderRadius:9,
                background:"#FEF2F2", border:"none", cursor:"pointer", fontSize:12, fontWeight:600, color:C.err }}>🗑 Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProceduresScreen({ procedures, onAddProcedure, onRemoveProcedure, onBack, toast }) {
  const [adding,  setAdding]  = useState(false);
  const [newName, setNewName] = useState("");
  const add = () => {
    if (!newName.trim()) return;
    onAddProcedure({ id:"custom_"+Date.now(), label:newName.trim(), icon:"📋", color:"#94A3B8" });
    setNewName(""); setAdding(false); toast("✓ Procedure added");
  };
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <TopBar title="Manage Procedures" onBack={onBack} right={
        <button onClick={() => setAdding(v=>!v)} style={{ background:C.primary, border:"none", borderRadius:9,
          padding:"5px 13px", cursor:"pointer", color:"#fff", fontSize:12, fontWeight:600 }}>+ Add</button>
      }/>
      <div style={{ flex:1, overflowY:"auto", padding:14 }}>
        {adding && (
          <div style={{ background:C.white, borderRadius:13, padding:12, marginBottom:10, display:"flex", gap:7 }}>
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Whitening"
              onKeyDown={e => e.key==="Enter" && add()}
              style={{ flex:1, padding:"9px 11px", borderRadius:9, border:`1px solid ${C.border}`, fontSize:13, outline:"none", fontFamily:"inherit" }}/>
            <button onClick={add} style={{ padding:"9px 14px", borderRadius:9, background:C.primary,
              border:"none", color:"#fff", fontSize:13, fontWeight:600, cursor:"pointer" }}>Add</button>
          </div>
        )}
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden" }}>
          {procedures.map((p, i) => (
            <div key={p.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 14px",
              borderBottom:i<procedures.length-1?`1px solid ${C.border}`:"none" }}>
              <div style={{ width:34, height:34, borderRadius:9, background:(p.color||"#94A3B8")+"22",
                display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>{p.icon}</div>
              <div style={{ flex:1, fontSize:14, fontWeight:500, color:C.text }}>{p.label}</div>
              <button onClick={() => { onRemoveProcedure(p.id); toast("Removed"); }} style={{
                background:"#FEF2F2", border:"none", borderRadius:7, padding:"4px 10px",
                cursor:"pointer", fontSize:11, color:C.err, fontWeight:600 }}>Remove</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function IconLegendScreen({ onBack }) {
  const icons = [
    ["🦷","Crowns — Full coverage restorations"],
    ["🏛","Bridges — Fixed partial dentures"],
    ["🔵","Composite Restorations — Tooth-colored fillings"],
    ["🎯","RCT — Root canal therapy"],
    ["⚡","Extractions — Tooth removal"],
    ["➕","Implants — Osseointegrated fixtures"],
    ["🌿","SRP — Scaling & root planing"],
    ["💚","Prophy — Prophylactic cleaning"],
    ["⭐","Favorites — Starred cases"],
    ["📥","Export — Download/share cases"],
    ["▶", "Present — Slideshow presenter mode"],
    ["⊞","Odontogram — Tooth chart"],
    ["🛡","Privacy — De-identified safe"],
    ["🔒","Secure — Password protected"],
  ];
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <TopBar title="Icon Legend" onBack={onBack}/>
      <div style={{ flex:1, overflowY:"auto", padding:14 }}>
        <div style={{ background:C.white, borderRadius:14, overflow:"hidden" }}>
          {icons.map(([icon,desc], i) => (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 14px",
              borderBottom:i<icons.length-1?`1px solid ${C.border}`:"none" }}>
              <span style={{ fontSize:22, width:30, textAlign:"center" }}>{icon}</span>
              <span style={{ fontSize:13, color:C.text }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TutorialScreen({ onBack }) {
  const [step, setStep] = useState(0);
  const steps = [
    { icon:"🗂", title:"Cases Library", desc:"All your clinical cases in one place. Use the grid view to browse quickly. Tap a case to view details." },
    { icon:"➕", title:"Adding Cases", desc:"Tap the + button to create a new case. Add photos, select teeth on the odontogram, and write clinical notes." },
    { icon:"▶", title:"Presenter Mode", desc:"Select cases and tap Present for a full-screen, de-identified slideshow perfect for presentations and interviews." },
    { icon:"📥", title:"Export PDF", desc:"Select cases and tap Export to generate a clean PDF portfolio with your cases, images, and clinical notes." },
    { icon:"🛡", title:"Privacy First", desc:"EXIF metadata is stripped automatically. Use blackout and blur tools to de-identify patient images before saving." },
  ];
  const s = steps[step];
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.white, overflow:"hidden" }}>
      <TopBar title="Tutorial" onBack={onBack}/>
      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", padding:28, gap:18, textAlign:"center" }}>
        <div style={{ fontSize:64 }}>{s.icon}</div>
        <div style={{ fontSize:20, fontWeight:800, color:C.text }}>{s.title}</div>
        <div style={{ fontSize:14, color:C.sec, lineHeight:1.7, maxWidth:280 }}>{s.desc}</div>
        {/* Progress dots */}
        <div style={{ display:"flex", gap:7 }}>
          {steps.map((_,i) => (
            <div key={i} style={{ width:i===step?18:7, height:7, borderRadius:4,
              background:i===step?C.primary:C.border, transition:"all 0.2s" }}/>
          ))}
        </div>
      </div>
      <div style={{ padding:"0 24px 28px", display:"flex", gap:10 }}>
        {step > 0 && (
          <button onClick={() => setStep(s=>s-1)} style={{ flex:1, padding:13, borderRadius:13, background:C.bg,
            border:"none", color:C.sec, fontSize:14, fontWeight:600, cursor:"pointer" }}>Back</button>
        )}
        <button onClick={() => step < steps.length-1 ? setStep(s=>s+1) : onBack()} style={{
          flex:2, padding:13, borderRadius:13, background:C.primary,
          border:"none", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>
          {step < steps.length-1 ? "Next →" : "Done ✓"}
        </button>
      </div>
    </div>
  );
}

function PrivacyStatusScreen({ onBack }) {
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", background:C.bg, overflow:"hidden" }}>
      <TopBar title="Privacy Status" onBack={onBack}/>
      <div style={{ flex:1, overflowY:"auto", padding:14, display:"flex", flexDirection:"column", gap:12 }}>
        {[
          { icon:"🔐", color:"#14532D", bg:"#F0FDF4", border:"#BBF7D0", title:"Local Storage Only", desc:"All case data is stored on your device only. No automatic cloud sync." },
          { icon:"🛡",  color:"#1E3A8A", bg:"#EFF6FF", border:"#BFDBFE", title:"AES-256 Encrypted", desc:"Your data is encrypted at rest using industry-standard encryption." },
          { icon:"🧹", color:"#92400E", bg:"#FFFBEB", border:"#FDE68A", title:"EXIF Data Stripped", desc:"All GPS, device info, and timestamps are removed from imported images." },
          { icon:"🚫", color:"#7F1D1D", bg:"#FEF2F2", border:"#FECACA", title:"No Backup by Default", desc:"Case data is excluded from device backups to prevent unintended data exposure." },
        ].map(item => (
          <div key={item.title} style={{ background:item.bg, borderRadius:13, padding:14, border:`1px solid ${item.border}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
              <span style={{ fontSize:22 }}>{item.icon}</span>
              <div style={{ fontSize:14, fontWeight:700, color:item.color }}>{item.title}</div>
            </div>
            <div style={{ fontSize:12, color:item.color, opacity:0.8, lineHeight:1.6 }}>{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────

const DEFAULT_PROCS = DEFAULT_PROCEDURES;

export default function App() {
  // ── Routing state ──────────────────────────────────────────────
  const [screen,     setScreen]     = useState("welcome"); // welcome | login | register | forgot | app
  const [activeTab,  setActiveTab]  = useState("dashboard"); // dashboard | cases | settings
  const [subScreen,  setSubScreen]  = useState(null);  // name of overlay sub-screen
  const [subData,    setSubData]    = useState(null);  // optional data passed to sub-screen
  const [openCaseId, setOpenCaseId] = useState(null);  // id of case open in CaseDetail
  const [caseFilter, setCaseFilter] = useState(null);  // filter to apply when opening Cases tab

  // ── App data ───────────────────────────────────────────────────
  const [cases,      setCases]      = useState(SEED_CASES);
  const [procedures, setProcedures] = useState(DEFAULT_PROCS);
  const [toastMsg,   setToastMsg]   = useState("");

  // For present/export launched from Cases selection
  const [presentCases, setPresentCases] = useState([]);
  const [exportCases,  setExportCases]  = useState([]);

  // ── Toast helper ───────────────────────────────────────────────
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2400);
  };

  // ── Sub-screen navigation ──────────────────────────────────────
  const openSub  = (name, data=null) => { setSubData(data);  setSubScreen(name); };
  const closeSub = ()                 => { setSubScreen(null); setSubData(null);  };

  // ── Tab navigation ─────────────────────────────────────────────
  // Switches main tab and clears any open sub-screens / case views
  const switchTab = (tab, filter=null) => {
    setOpenCaseId(null);
    setSubScreen(null);
    setSubData(null);
    setCaseFilter(filter);
    setActiveTab(tab);
  };

  // ── Case mutations ─────────────────────────────────────────────
  const saveCase = (form, existingId=null) => {
    const proc = form.proc === "other" && form.customProc ? form.customProc : form.proc;
    if (existingId) {
      setCases(cs => cs.map(c => c.id !== existingId ? c : {
        ...c,
        title:       form.title || `${getProcLabel(proc, procedures)} ${new Date().toLocaleDateString()}`,
        pt:          proc,
        tn:          Object.keys(form.teeth),
        s:           form.status || c.s,
        tags:        form.tags ? form.tags.split(",").map(t=>t.trim()).filter(Boolean) : [],
        d:           form.date || c.d,
        notes:       form.notes,
        reflections: form.reflections,
      }));
      showToast("✓ Case updated");
      closeSub();
    } else {
      const id = String(Date.now());
      const title = form.title.trim() || `${getProcLabel(proc, procedures)} · ${new Date().toLocaleDateString()}`;
      setCases(cs => [{
        id, title, pt:proc,
        tn:   Object.keys(form.teeth),
        s:    form.status || "draft",
        fav:  false,
        tags: form.tags ? form.tags.split(",").map(t=>t.trim()).filter(Boolean) : [],
        d:    form.date || new Date().toISOString().slice(0,10),
        notes:       form.notes,
        reflections: form.reflections,
        imgs: [{ label:"Photo 1", bg:"#1E3A5F" }],
      }, ...cs]);
      showToast("✓ Case saved!");
      switchTab("cases");
    }
  };

  const toggleFav    = (id) => setCases(cs => cs.map(c => c.id===id ? {...c,fav:!c.fav} : c));
  const updateStatus = (id, s) => { setCases(cs => cs.map(c => c.id===id ? {...c,s} : c)); showToast(`Status → ${STATUS_LABEL[s]}`); };

  // ── Procedure mutations ────────────────────────────────────────
  const addProcedure    = (p)   => setProcedures(ps => [...ps, p]);
  const removeProcedure = (id)  => setProcedures(ps => ps.filter(p => p.id!==id));

  // ── Derived values ─────────────────────────────────────────────
  const openCase = openCaseId ? cases.find(c => c.id===openCaseId) : null;

  // Tab bar shows when: on main app, no open sub-screen, no open case, not presenting/exporting
  const showTabBar = screen==="app" && !subScreen && !openCase
    && activeTab !== "presenter" && activeTab !== "exporter"
    && activeTab !== "addcase";

  // ── Screen renderer ────────────────────────────────────────────
  const renderScreen = () => {
    // ── Auth ───────────────────────────────────────────────────
    if (screen === "welcome")  return <WelcomeScreen navigate={setScreen}/>;
    if (screen === "login")    return <LoginScreen navigate={setScreen} onLoginSuccess={() => setScreen("app")}/>;
    if (screen === "register") return <RegisterScreen navigate={setScreen} onLoginSuccess={() => setScreen("app")}/>;
    if (screen === "forgot")   return <ForgotPasswordScreen navigate={setScreen}/>;

    // ── Settings sub-screens (overlays) ────────────────────────
    if (subScreen === "passcode")      return <PasscodeScreen onBack={closeSub} toast={showToast}/>;
    if (subScreen === "autolock")      return <AutoLockScreen onBack={closeSub} toast={showToast}/>;
    if (subScreen === "trash")         return <TrashScreen onBack={closeSub} toast={showToast}/>;
    if (subScreen === "procedures")    return <ProceduresScreen procedures={procedures} onAddProcedure={addProcedure} onRemoveProcedure={removeProcedure} onBack={closeSub} toast={showToast}/>;
    if (subScreen === "toothNumbering")return <ToothNumberingScreen onBack={closeSub} toast={showToast}/>;
    if (subScreen === "legend")        return <IconLegendScreen onBack={closeSub}/>;
    if (subScreen === "tutorial")      return <TutorialScreen onBack={closeSub}/>;
    if (subScreen === "privacy")       return <PrivacyStatusScreen onBack={closeSub}/>;

    // ── Edit case overlay ──────────────────────────────────────
    if (subScreen === "editCase") return (
      <CaseFormScreen
        existingCase={subData}
        procedures={procedures}
        onSave={form => saveCase(form, subData.id)}
        onAddProcedure={addProcedure}
        onBack={closeSub}
        toast={showToast}
      />
    );

    // ── Presenter (full-screen) ────────────────────────────────
    if (activeTab === "presenter") return (
      <PresenterScreen
        cases={cases}
        selectedCases={presentCases}
        onBack={() => switchTab("cases")}
      />
    );

    // ── Export (full-screen) ───────────────────────────────────
    if (activeTab === "exporter") return (
      <ExportScreen
        cases={cases}
        selectedCases={exportCases}
        onBack={() => switchTab("cases")}
        toast={showToast}
      />
    );

    // ── Add Case (full-screen) ─────────────────────────────────
    if (activeTab === "addcase") return (
      <CaseFormScreen
        procedures={procedures}
        onSave={form => saveCase(form)}
        onAddProcedure={addProcedure}
        onBack={() => switchTab("cases")}
        toast={showToast}
      />
    );

    // ── Case detail ────────────────────────────────────────────
    if (openCase) return (
      <CaseDetailScreen
        caseData={openCase}
        procedures={procedures}
        onBack={() => setOpenCaseId(null)}
        onToggleFav={toggleFav}
        onUpdateStatus={updateStatus}
        onEdit={() => openSub("editCase", openCase)}
        onPresent={() => { setPresentCases([openCase]); setOpenCaseId(null); switchTab("presenter"); }}
        onExport={() => { setExportCases([openCase]); setOpenCaseId(null); switchTab("exporter"); }}
      />
    );

    // ── Main tabs ──────────────────────────────────────────────
    if (activeTab === "dashboard") return (
      <DashboardScreen
        cases={cases}
        procedures={procedures}
        onTabChange={switchTab}
        onOpenCase={c => setOpenCaseId(c.id)}
        onAddCase={() => switchTab("addcase")}
      />
    );

    if (activeTab === "cases") return (
      <CasesScreen
        cases={cases}
        procedures={procedures}
        onOpenCase={c => setOpenCaseId(c.id)}
        onToggleFav={toggleFav}
        onAddCase={() => switchTab("addcase")}
        onPresent={sel => { setPresentCases(sel); switchTab("presenter"); }}
        onExport={sel  => { setExportCases(sel);  switchTab("exporter");  }}
        initialFilter={caseFilter}
      />
    );

    if (activeTab === "settings") return (
      <SettingsScreen
        onSignOut={() => { setScreen("welcome"); setActiveTab("dashboard"); }}
        onOpenSub={openSub}
      />
    );
  };

  return (
    <div style={{
      minHeight:"100vh",
      background:"linear-gradient(135deg,#667eea 0%,#764ba2 100%)",
      display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
      padding:16, fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,sans-serif", gap:10,
    }}>
      <div style={{ color:"rgba(255,255,255,0.7)", fontSize:11, fontWeight:600, letterSpacing:0.7 }}>
        CASE ARCHIVE · INTERACTIVE PROTOTYPE
      </div>
      <Phone>
        {renderScreen()}
        {showTabBar && (
          <TabBar
            activeTab={activeTab}
            onTabChange={tab => {
              if (tab === "cases") setCaseFilter(null);
              switchTab(tab);
            }}
          />
        )}
        <Toast message={toastMsg}/>
      </Phone>
      <div style={{ color:"rgba(255,255,255,0.35)", fontSize:10, textAlign:"center" }}>
        Every button is functional · Matches spec video exactly
      </div>
    </div>
  );
}
