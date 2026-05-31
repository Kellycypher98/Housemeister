import { useState, useEffect } from "react";
import { supabaseService } from "./services/supabase";

const DEFAULT_NAMES = ["Alex", "Jordan", "Sam", "Riley", "Morgan"];
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const ZONES = [
  { id: "kitchen",  label: "Kitchen",          icon: "🍳", color: "#81C784" },
  { id: "hallway",  label: "Hallway",           icon: "🚪", color: "#FFB74D" },
  { id: "bathroom", label: "Bathroom",          icon: "🚿", color: "#4FC3F7" },
  { id: "bins",     label: "Bins & Recycling",  icon: "🗑️", color: "#F48FB1" },
];

const TOTAL_WEEKS = 8;

function getMondayOf(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fmt(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function buildWeeks(startDate: Date) {
  const monday = getMondayOf(startDate);
  return Array.from({ length: TOTAL_WEEKS }, (_, i) => {
    const weekStart = new Date(monday);
    weekStart.setDate(monday.getDate() + i * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    return {
      key: `week-${i}`,
      label: `Week ${i + 1}`,
      start: new Date(weekStart),
      end: new Date(weekEnd),
      dateRange: `${fmt(weekStart)} – ${fmt(weekEnd)}`,
    };
  });
}

function getCurrentWeekIndex(weeks: Array<{ start: Date; end: Date }>) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < weeks.length; i++) {
    if (today >= weeks[i].start && today <= weeks[i].end) return i;
  }
  if (today < weeks[0].start) return 0;
  return weeks.length - 1;
}

function generateRoster(names: string[], weeks: Array<{ key: string }>) {
  const roster: Record<string, Record<string, string>> = {};
  weeks.forEach((week, wi) => {
    roster[week.key] = {};
    ZONES.forEach((zone, zi) => {
      const personIndex = (wi + zi) % names.length;
      roster[week.key][zone.id] = names[personIndex];
    });
  });
  return roster;
}

function toInputDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function CleaningRoster() {
  const [startDateStr, setStartDateStr] = useState(toInputDate(new Date()));
  const [names, setNames] = useState([...DEFAULT_NAMES]);
  const [editing, setEditing] = useState(false);
  const [tempNames, setTempNames] = useState([...DEFAULT_NAMES]);
  const [editingDate, setEditingDate] = useState(false);
  const [now, setNow] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [showShuffleConfirm, setShowShuffleConfirm] = useState(false);
  const [shuffleCooldown, setShuffleCooldown] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);
  const [secretPhrase, setSecretPhrase] = useState("");
  const [phraseError, setPhraseError] = useState(false);
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [tempPhones, setTempPhones] = useState<Record<string, string>>({});
  const [sendingNotification, setSendingNotification] = useState(false);
  const [notificationResult, setNotificationResult] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Load settings from Supabase on component mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        const settings = await supabaseService.getSettings();
        if (settings) {
          const parsedNames = typeof settings.names === 'string'
            ? JSON.parse(settings.names)
            : settings.names;
          const parsedPhones = typeof settings.phones === 'string'
            ? JSON.parse(settings.phones)
            : (settings.phones ?? {});
          setNames(parsedNames);
          setPhones(parsedPhones);
          setTempPhones(parsedPhones);
          setStartDateStr(settings.start_date);
          setTempNames(parsedNames);
          if (settings.id) {
            setSettingsId(settings.id);
          }
        } else {
          // Use defaults if no settings found
          setNames(DEFAULT_NAMES);
          setTempNames(DEFAULT_NAMES);
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
        // Use defaults on error
        setNames(DEFAULT_NAMES);
        setTempNames(DEFAULT_NAMES);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  // Auto-save settings when names or start date changes
  useEffect(() => {
    if (!loading) {
      const saveSettings = async () => {
        try {
          setSaving(true);
          const settingsData = {
            names,
            phones,
            start_date: startDateStr,
          };
          
          let result;
          if (settingsId) {
            // Update existing settings
            result = await supabaseService.updateSettings(settingsId, settingsData);
          } else {
            // Create new settings
            result = await supabaseService.saveSettings(settingsData);
          }
          
          if (result && result.id) {
            setSettingsId(result.id);
          }
        } catch (error) {
          console.error('Failed to save settings:', error);
        } finally {
          setSaving(false);
        }
      };

      const timeoutId = setTimeout(saveSettings, 1000);
      return () => clearTimeout(timeoutId);
    }
  }, [names, phones, startDateStr, loading, settingsId]);

  const startDate = new Date(startDateStr + "T00:00:00");
  const weeks = buildWeeks(startDate);
  const currentWeekIdx = getCurrentWeekIndex(weeks);

  const [activeWeekKey, setActiveWeekKey] = useState(() => weeks[currentWeekIdx].key);

  useEffect(() => {
    const w = buildWeeks(new Date(startDateStr + "T00:00:00"));
    setActiveWeekKey(w[getCurrentWeekIndex(w)].key);
  }, [startDateStr]);

  const roster: Record<string, Record<string, string>> = generateRoster(names, weeks);
  const activeWeek = weeks.find(w => w.key === activeWeekKey) || weeks[0];
  const currentRoster = roster[activeWeekKey] || {};

  const handleSaveNames = () => {
    const cleaned = tempNames.map(n => n.trim() || "—");
    // Re-key phones under new names (matched by position)
    const rekeyed: Record<string, string> = {};
    cleaned.forEach((name, i) => {
      const oldName = names[i];
      if (tempPhones[name]) rekeyed[name] = tempPhones[name];
      else if (oldName && tempPhones[oldName]) rekeyed[name] = tempPhones[oldName];
    });
    setNames(cleaned);
    setPhones({ ...rekeyed, ...tempPhones });
    setEditing(false);
    setTempNames(cleaned);
  };

  const handleSendNotification = async () => {
    setSendingNotification(true);
    setNotificationResult(null);
    try {
      const result = await supabaseService.triggerWhatsAppNotification(SUPABASE_URL, SUPABASE_ANON_KEY);
      if (result.success) {
        const sent = result.results?.filter((r: { status: string }) => r.status.startsWith('sent')).length ?? 0;
        const skipped = result.results?.filter((r: { status: string }) => r.status.startsWith('skipped')).length ?? 0;
        setNotificationResult(`✅ Sent to ${sent} flatmate(s)${skipped ? `, ${skipped} skipped (no number)` : ''}`);
      } else {
        setNotificationResult(`❌ ${result.error ?? 'Failed to send'}`);
      }
    } catch {
      setNotificationResult('❌ Could not reach notification service');
    } finally {
      setSendingNotification(false);
      setTimeout(() => setNotificationResult(null), 6000);
    }
  };

  const handleShareWhatsApp = () => {
    const assignedNames = new Set(Object.values(currentRoster));
    const restingName = names.find(n => !assignedNames.has(n));
    const lines = ZONES.map(z => `${z.icon} *${z.label}* → ${currentRoster[z.id]}`).join('\n');
    const rest = restingName ? `\n\n😴 ${restingName} has a rest week.` : '';
    const text = `🏠 *HouseMeister – ${activeWeek.label}*\n📅 ${activeWeek.dateRange}\n\n${lines}${rest}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleShuffleRoster = () => {
    // Check cooldown
    const lastShuffle = localStorage.getItem('lastShuffleTime');
    const COOLDOWN_MINUTES = 5;
    
    if (lastShuffle) {
      const timeSinceLastShuffle = Date.now() - parseInt(lastShuffle);
      const cooldownRemaining = COOLDOWN_MINUTES * 60 * 1000 - timeSinceLastShuffle;
      
      if (cooldownRemaining > 0) {
        const minutesLeft = Math.ceil(cooldownRemaining / 60000);
        alert(`Please wait ${minutesLeft} minute(s) before shuffling again.`);
        return;
      }
    }
    
    // Show confirmation dialog
    setShowShuffleConfirm(true);
  };

  const confirmShuffle = () => {
    if (secretPhrase !== "hausmeister") {
      setPhraseError(true);
      return;
    }
    
    const shuffled = [...names];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setNames(shuffled);
    setTempNames(shuffled);
    setShowShuffleConfirm(false);
    setSecretPhrase("");
    setPhraseError(false);
    
    // Store shuffle time and start cooldown
    localStorage.setItem('lastShuffleTime', Date.now().toString());
    setShuffleCooldown(true);
    setCooldownTime(5 * 60); // 5 minutes in seconds
    
    // Cooldown timer
    const timer = setInterval(() => {
      setCooldownTime(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setShuffleCooldown(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const cancelShuffle = () => {
    setShowShuffleConfirm(false);
    setSecretPhrase("");
    setPhraseError(false);
  };

  const timeStr = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dateStr = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f13", fontFamily: "'DM Sans','Segoe UI',sans-serif", color: "#f0ede8" }}>

      {/* Shuffle Confirmation Modal */}
      {showShuffleConfirm && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
        }}>
          <div style={{
            background: "rgba(26, 26, 46, 0.95)",
            border: "1px solid rgba(255, 183, 74, 0.3)",
            borderRadius: 16,
            padding: 24,
            maxWidth: 400,
            width: "90%",
            boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
          }}>
            <h3 style={{
              margin: "0 0 12px",
              fontSize: 18,
              fontWeight: 700,
              color: "#FFB74D",
            }}>
              🎲 Confirm Shuffle
            </h3>
            <p style={{
              margin: "0 0 20px",
              fontSize: 14,
              lineHeight: 1.5,
              color: "#f0ede8",
            }}>
              Are you sure you want to shuffle the roster? This will randomize all flatmate names and cannot be undone.
            </p>
            <div style={{ marginBottom: 20 }}>
              <label style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "#8899aa",
                marginBottom: 8,
              }}>
                Enter secret phrase to confirm:
              </label>
              <input
                type="text"
                value={secretPhrase}
                onChange={(e) => {
                  setSecretPhrase(e.target.value);
                  setPhraseError(false);
                }}
                placeholder="Enter secret phrase"
                style={{
                  width: "100%",
                  background: "rgba(255, 255, 255, 0.07)",
                  border: phraseError ? "1px solid rgba(255, 100, 100, 0.5)" : "1px solid rgba(255, 255, 255, 0.1)",
                  borderRadius: 8,
                  padding: "10px 12px",
                  color: "#f0ede8",
                  fontSize: 14,
                  fontFamily: "inherit",
                  outline: "none",
                }}
              />
              {phraseError && (
                <div style={{
                  fontSize: 12,
                  color: "#ff6b6b",
                  marginTop: 6,
                }}>
                  ❌ Incorrect secret phrase. Please try again.
                </div>
              )}
            </div>
            <div style={{
              display: "flex",
              gap: 12,
              justifyContent: "flex-end",
            }}>
              <button
                onClick={cancelShuffle}
                style={{
                  background: "rgba(255, 255, 255, 0.1)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  color: "#f0ede8",
                  padding: "10px 20px",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: "inherit",
                }}
              >
                Cancel
              </button>
              <button
                onClick={confirmShuffle}
                style={{
                  background: "rgba(255, 183, 74, 0.15)",
                  border: "1px solid rgba(255, 183, 74, 0.4)",
                  color: "#FFB74D",
                  padding: "10px 20px",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: "inherit",
                }}
              >
                🎲 Shuffle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%)",
        padding: "24px 20px 18px",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{ position:"absolute",top:-40,right:-40,width:200,height:200,background:"radial-gradient(circle,rgba(79,195,247,0.12) 0%,transparent 70%)",borderRadius:"50%" }} />

        <div style={{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",flexWrap:"wrap",gap:12 }}>
          <div>
            <div style={{ fontSize:11,letterSpacing:"0.2em",textTransform:"uppercase",color:"#4FC3F7",marginBottom:5,fontWeight:600 }}>🏠 Flat Cleaning System</div>
            <h1 style={{ margin:0,fontSize:24,fontWeight:800,letterSpacing:"-0.5px",lineHeight:1 }}>Roster & Duties</h1>
          </div>
          {/* Live Clock */}
          <div style={{ textAlign:"right",background:"rgba(0,0,0,0.25)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:10,padding:"10px 14px" }}>
            <div style={{ fontSize:22,fontWeight:800,fontVariantNumeric:"tabular-nums",letterSpacing:"0.05em",color:"#4FC3F7" }}>{timeStr}</div>
            <div style={{ fontSize:11,color:"#8899aa",marginTop:2 }}>{dateStr}</div>
          </div>
        </div>

        {/* Start date reference */}
        <div style={{ marginTop:14,display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,position:"relative" }}>
          <span style={{ fontSize:12,color:"#667788" }}>📅 Roster start:</span>
          {editingDate ? (
            <>
              <input type="date" value={startDateStr} onChange={e => setStartDateStr(e.target.value)}
                style={{ background:"rgba(255,255,255,0.07)",border:"1px solid rgba(79,195,247,0.4)",borderRadius:7,padding:"5px 10px",color:"#f0ede8",fontSize:13,fontFamily:"inherit",outline:"none" }} />
              <button onClick={() => setEditingDate(false)} style={{ background:"rgba(129,199,132,0.15)",border:"1px solid rgba(129,199,132,0.3)",color:"#81C784",padding:"5px 12px",borderRadius:7,cursor:"pointer",fontSize:12,fontWeight:600,fontFamily:"inherit" }}>✓ Done</button>
            </>
          ) : (
            <>
              <span style={{ background:"rgba(79,195,247,0.1)",border:"1px solid rgba(79,195,247,0.2)",borderRadius:6,padding:"4px 10px",fontSize:13,color:"#4FC3F7",fontWeight:600 }}>
                {fmt(getMondayOf(startDate))} · Week 1
              </span>
              <button onClick={() => setEditingDate(true)} style={{ background:"transparent",border:"1px solid rgba(255,255,255,0.1)",color:"#8899aa",padding:"4px 10px",borderRadius:6,cursor:"pointer",fontSize:12,fontFamily:"inherit" }}>Change</button>
            </>
          )}
          {saving && (
            <span style={{ fontSize:11,color:"#FFB74D",fontStyle:"italic" }}>💾 Saving...</span>
          )}
          {loading && (
            <span style={{ fontSize:11,color:"#4FC3F7",fontStyle:"italic" }}>⏳ Loading...</span>
          )}
          <button 
            onClick={handleShuffleRoster}
            disabled={shuffleCooldown}
            style={{
              background: shuffleCooldown ? "rgba(255,255,255,0.05)" : "rgba(255,183,74,0.12)",
              border: shuffleCooldown ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(255,183,74,0.3)",
              color: shuffleCooldown ? "#667788" : "#FFB74D",
              padding:"5px 14px",
              borderRadius:7,
              cursor: shuffleCooldown ? "not-allowed" : "pointer",
              fontSize:12,
              fontWeight:600,
              fontFamily:"inherit",
              position:"relative",
              zIndex:10,
              pointerEvents:"auto",
              opacity: shuffleCooldown ? 0.5 : 1,
            }}
          >
            {shuffleCooldown ? `⏳ ${Math.ceil(cooldownTime / 60)}m` : "🎲 Shuffle"}
          </button>
          <button
            onClick={() => {
              setTempNames([...names]);
              setTempPhones({ ...phones });
              setEditing(true);
            }}
            style={{
              marginLeft:"8px",
              background: editing ? "rgba(255,100,100,0.15)" : "rgba(79,195,247,0.12)",
              border:`1px solid ${editing ? "rgba(255,100,100,0.3)" : "rgba(79,195,247,0.3)"}`,
              color: editing ? "#ff6b6b" : "#4FC3F7",
              padding:"5px 14px",
              borderRadius:7,
              cursor:"pointer",
              fontSize:12,
              fontWeight:600,
              fontFamily:"inherit",
              position:"relative",
              zIndex:10,
              pointerEvents:"auto",
            }}
          >
            {editing ? "✕ Cancel" : "✏️ Edit Names"}
          </button>
          <button
            onClick={handleSendNotification}
            disabled={sendingNotification}
            style={{
              marginLeft:"8px",
              background: sendingNotification ? "rgba(255,255,255,0.05)" : "rgba(37,211,102,0.12)",
              border:`1px solid ${sendingNotification ? "rgba(255,255,255,0.1)" : "rgba(37,211,102,0.3)"}`,
              color: sendingNotification ? "#667788" : "#25d366",
              padding:"5px 14px",
              borderRadius:7,
              cursor: sendingNotification ? "not-allowed" : "pointer",
              fontSize:12,
              fontWeight:600,
              fontFamily:"inherit",
              position:"relative",
              zIndex:10,
              pointerEvents:"auto",
              opacity: sendingNotification ? 0.6 : 1,
            }}
          >
            {sendingNotification ? "⏳ Sending…" : "📲 Send Now"}
          </button>
          {notificationResult && (
            <span style={{ fontSize:12, color: notificationResult.startsWith('✅') ? "#25d366" : "#ff6b6b" }}>
              {notificationResult}
            </span>
          )}
        </div>
      </div>

      <div style={{ padding:"18px 16px",maxWidth:680,margin:"0 auto" }}>

        {/* How it works */}
        <div style={{ marginBottom:18,background:"rgba(255,183,74,0.05)",border:"1px solid rgba(255,183,74,0.12)",borderRadius:12,padding:"13px 15px" }}>
          <div style={{ fontWeight:700,fontSize:12,color:"#FFB74D",marginBottom:8,letterSpacing:"0.08em" }}>📋 How It Works</div>
          {["Set a roster start date — the system anchors all weeks from that Monday",
            "Today's week is auto-detected and highlighted in green",
            "Each flatmate rotates through all 4 zones over the 8-week cycle",
            "One flatmate gets a rest week each week since there are 5 people and 4 duties"
          ].map((rule,i) => (
            <div key={i} style={{ display:"flex",gap:7,fontSize:12,color:"#aab0bb",marginBottom:4 }}>
              <span style={{ color:"#FFB74D",flexShrink:0 }}>→</span>{rule}
            </div>
          ))}
        </div>

        {/* Edit Names */}
        {editing && (
          <div style={{ background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderRadius:14,padding:"16px",marginBottom:18 }}>
            <div style={{ fontSize:12,fontWeight:700,color:"#4FC3F7",marginBottom:12,letterSpacing:"0.1em",textTransform:"uppercase" }}>Flatmate Names</div>
            <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
              {tempNames.map((name,i) => (
                <div key={i} style={{ display:"flex",alignItems:"center",gap:7 }}>
                  <div style={{ width:24,height:24,borderRadius:"50%",background:`hsl(${i*70},60%,50%)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,flexShrink:0,color:"#fff" }}>{i+1}</div>
                  <input value={name} onChange={e => { const n=[...tempNames]; n[i]=e.target.value; setTempNames(n); }}
                    placeholder="Name"
                    style={{ flex:1,background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:7,padding:"6px 9px",color:"#f0ede8",fontSize:13,fontFamily:"inherit",outline:"none",minWidth:0 }} />
                  <input
                    value={tempPhones[name] ?? ""}
                    onChange={e => setTempPhones(p => ({ ...p, [name]: e.target.value }))}
                    placeholder="+44… (WhatsApp)"
                    style={{ flex:1,background:"rgba(79,195,247,0.06)",border:"1px solid rgba(79,195,247,0.15)",borderRadius:7,padding:"6px 9px",color:"#f0ede8",fontSize:13,fontFamily:"inherit",outline:"none",minWidth:0 }} />
                </div>
              ))}
            </div>
            <button onClick={handleSaveNames} style={{ marginTop:12,width:"100%",background:"linear-gradient(135deg,#4FC3F7,#0288D1)",border:"none",borderRadius:8,padding:"9px",color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit" }}>Save Names & Numbers</button>
          </div>
        )}

        {/* Week List */}
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:11,letterSpacing:"0.15em",textTransform:"uppercase",color:"#667788",marginBottom:8 }}>Select Week</div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:8 }}>
            {weeks.map((w,i) => {
              const isCurrent = i === currentWeekIdx;
              const isActive = w.key === activeWeekKey;
              const isPast = w.end < now && !isCurrent;
              return (
                <button key={w.key} onClick={() => setActiveWeekKey(w.key)} style={{
                  display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
                  padding:"12px 8px",borderRadius:12,textAlign:"center",fontFamily:"inherit",cursor:"pointer",
                  border: isActive ? "2px solid #4FC3F7" : isCurrent ? "2px solid rgba(129,199,132,0.5)" : "1px solid rgba(255,255,255,0.08)",
                  background: isActive 
                    ? "linear-gradient(135deg,rgba(79,195,247,0.15),rgba(79,195,247,0.08))" 
                    : isCurrent 
                      ? "linear-gradient(135deg,rgba(129,199,132,0.12),rgba(129,199,132,0.06))" 
                      : "rgba(255,255,255,0.03)",
                  opacity: isPast ? 0.5 : 1,
                  transition: "all 0.2s ease",
                  transform: isActive ? "scale(1.02)" : "scale(1)",
                  boxShadow: isActive ? "0 4px 12px rgba(79,195,247,0.2)" : isCurrent ? "0 2px 8px rgba(129,199,132,0.15)" : "none",
                  position: "relative",
                  overflow: "hidden",
                }}>
                  {isCurrent && (
                    <div style={{
                      position: "absolute",top: 4,right: 4,
                      width: 8,height: 8,borderRadius: "50%",
                      background: "#81C784",boxShadow: "0 0 8px rgba(129,199,132,0.6)",
                      animation: "pulse 2s infinite"
                    }} />
                  )}
                  <div style={{ fontSize:14,fontWeight:800,color: isActive ? "#4FC3F7" : isCurrent ? "#81C784" : "#8899aa",marginBottom:4 }}>
                    {w.label}
                  </div>
                  <div style={{ fontSize:10,color: isActive ? "#c8e6f8" : isCurrent ? "#a8d5a8" : "#556677",lineHeight:1.3,marginBottom:6 }}>
                    {w.dateRange}
                  </div>
                  <div style={{ display:"flex",gap:4,alignItems:"center" }}>
                    {isCurrent && (
                      <span style={{ 
                        background:"rgba(129,199,132,0.2)",border:"1px solid rgba(129,199,132,0.4)",
                        color:"#81C784",fontSize:9,fontWeight:700,padding:"2px 6px",borderRadius:12,
                        letterSpacing:"0.05em",textTransform:"uppercase"
                      }}>Current</span>
                    )}
                    {isPast && (
                      <span style={{ fontSize:9,color:"#445566",opacity:0.8 }}>✓ Done</span>
                    )}
                    {isActive && !isCurrent && (
                      <span style={{ 
                        background:"rgba(79,195,247,0.2)",border:"1px solid rgba(79,195,247,0.4)",
                        color:"#4FC3F7",fontSize:9,fontWeight:700,padding:"2px 6px",borderRadius:12,
                        letterSpacing:"0.05em",textTransform:"uppercase"
                      }}>Selected</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Week Duties Card */}
        <div style={{ background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.07)",borderRadius:14,overflow:"hidden",marginBottom:22 }}>
          <div style={{ padding:"12px 18px",background:"rgba(79,195,247,0.07)",borderBottom:"1px solid rgba(255,255,255,0.06)",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8 }}>
            <div>
              <span style={{ fontWeight:700,fontSize:15 }}>{activeWeek.label}</span>
              <span style={{ marginLeft:10,fontSize:13,color:"#8899aa" }}>{activeWeek.dateRange}</span>
            </div>
            <div style={{ display:"flex",alignItems:"center",gap:8 }}>
              {activeWeekKey === weeks[currentWeekIdx].key && (
                <span style={{ background:"rgba(129,199,132,0.15)",border:"1px solid rgba(129,199,132,0.3)",color:"#81C784",fontSize:10,fontWeight:700,padding:"3px 9px",borderRadius:20,letterSpacing:"0.08em",textTransform:"uppercase" }}>Current Week</span>
              )}
              <button
                onClick={handleShareWhatsApp}
                style={{ background:"rgba(37,211,102,0.12)",border:"1px solid rgba(37,211,102,0.3)",color:"#25d366",padding:"4px 12px",borderRadius:20,cursor:"pointer",fontSize:11,fontWeight:700,fontFamily:"inherit" }}
              >
                📲 Share to WhatsApp
              </button>
            </div>
          </div>
          {ZONES.map((zone,i) => {
            const person = currentRoster[zone.id] || "—";
            const personIndex = names.indexOf(person);
            return (
              <div key={zone.id} style={{ display:"flex",alignItems:"center",padding:"12px 18px",borderBottom: i<ZONES.length-1?"1px solid rgba(255,255,255,0.04)":"none",gap:12 }}>
                <div style={{ width:36,height:36,borderRadius:9,background:`${zone.color}18`,border:`1px solid ${zone.color}33`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0 }}>{zone.icon}</div>
                <div style={{ flex:1,fontWeight:600,fontSize:14 }}>{zone.label}</div>
                <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                  <div style={{ width:28,height:28,borderRadius:"50%",background:`hsl(${personIndex*70},55%,50%)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:"#fff",flexShrink:0 }}>{person[0]?.toUpperCase()}</div>
                  <span style={{ fontWeight:600,fontSize:14 }}>{person}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Table Overview */}
        <div style={{ marginBottom:12 }}>
          <div style={{ fontSize:11,letterSpacing:"0.15em",textTransform:"uppercase",color:"#667788",marginBottom:10 }}>Full Schedule</div>
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%",borderCollapse:"collapse",fontSize:12 }}>
              <thead>
                <tr>
                  <th style={{ padding:"8px 12px",textAlign:"left",color:"#667788",fontWeight:600,borderBottom:"1px solid rgba(255,255,255,0.08)",whiteSpace:"nowrap" }}>Zone</th>
                  {weeks.map((w,i) => (
                    <th key={w.key} onClick={() => setActiveWeekKey(w.key)} style={{
                      padding:"8px 7px",textAlign:"center",cursor:"pointer",whiteSpace:"nowrap",
                      color: w.key===activeWeekKey ? "#4FC3F7" : i===currentWeekIdx ? "#81C784" : "#667788",
                      fontWeight: w.key===activeWeekKey ? 700 : 600,
                      borderBottom:"1px solid rgba(255,255,255,0.08)",
                      background: w.key===activeWeekKey ? "rgba(79,195,247,0.05)" : i===currentWeekIdx ? "rgba(129,199,132,0.03)" : "transparent",
                    }}>
                      <div>W{i+1}</div>
                      <div style={{ fontSize:10,fontWeight:400,color:"#445566",marginTop:1 }}>{w.dateRange}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ZONES.map(zone => (
                  <tr key={zone.id}>
                    <td style={{ padding:"7px 12px",borderBottom:"1px solid rgba(255,255,255,0.04)",whiteSpace:"nowrap" }}>
                      <span style={{ marginRight:5 }}>{zone.icon}</span>
                      <span style={{ color:zone.color,fontWeight:600 }}>{zone.label}</span>
                    </td>
                    {weeks.map((w,i) => {
                      const person = roster[w.key][zone.id];
                      const isActive = w.key===activeWeekKey;
                      const pidx = names.indexOf(person);
                      return (
                        <td key={w.key} onClick={() => setActiveWeekKey(w.key)} style={{
                          padding:"7px 7px",textAlign:"center",cursor:"pointer",
                          borderBottom:"1px solid rgba(255,255,255,0.04)",
                          background: isActive ? "rgba(79,195,247,0.04)" : i===currentWeekIdx ? "rgba(129,199,132,0.02)" : "transparent",
                        }}>
                          <div style={{ 
                            display:"inline-flex",alignItems:"center",justifyContent:"center",
                            padding:"3px 6px",borderRadius:8,
                            background:`hsl(${pidx*70},55%,50%)`,color:"#fff",
                            fontSize:11,fontWeight:600,lineHeight:1.2,
                            minWidth: "50px"
                          }}>
                            {person}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop:12,display:"flex",flexWrap:"wrap",gap:6 }}>
            {names.map((name,i) => (
              <div key={i} style={{ display:"flex",alignItems:"center",gap:5,background:"rgba(255,255,255,0.04)",borderRadius:20,padding:"3px 9px",fontSize:12 }}>
                <div style={{ width:16,height:16,borderRadius:"50%",background:`hsl(${i*70},55%,50%)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800,color:"#fff" }}>{name[0]?.toUpperCase()}</div>
                <span style={{ color:"#ccc" }}>{name}</span>
              </div>
            ))}
          </div>
        </div>

        </div>
    </div>
  );
}
