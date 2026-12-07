import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Cloud, Crown, LogIn, LogOut, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { useHabitStore, type Habit, type Goal, type HistoryEntry } from "@/lib/habits/store";
import { activateProCode, cloudConfigured, downloadBackup, getCurrentUser, hasProAccess, requestPasswordReset, resendSignupConfirmation, signIn, signOut, signUp, uploadBackup, type CloudUser, type HabitBackup } from "@/lib/cloud/supabase";
type Mode = "signin" | "signup";
export function AccountPanel({ onProChange }: { onProChange?: (active: boolean) => void }) {
 const [user,setUser]=useState<CloudUser|null>(null), [pro,setPro]=useState(false), [mode,setMode]=useState<Mode>("signin");
 const [email,setEmail]=useState(""), [password,setPassword]=useState(""), [code,setCode]=useState("");
 const [busy,setBusy]=useState(false), [message,setMessage]=useState(""), [error,setError]=useState(""), [syncDate,setSyncDate]=useState("");
 const [pendingConfirmation,setPendingConfirmation]=useState(false);
 async function refresh(){ const current=await getCurrentUser(); setUser(current); const active = current ? await hasProAccess().catch(()=>false) : false; setPro(active); onProChange?.(active); }
 useEffect(()=>{
  void refresh();
  const onAuthCallback=(event:Event)=>{
   const detail=(event as CustomEvent<{success?:boolean;error?:string}>).detail;
   if(detail?.error){setError(detail.error);setMessage("");return;}
   if(detail?.success){setPendingConfirmation(false);setError("");setMessage("Почта подтверждена. Аккаунт активирован.");void refresh();}
  };
  window.addEventListener("cherta-auth-callback",onAuthCallback);
  return ()=>window.removeEventListener("cherta-auth-callback",onAuthCallback);
 },[]);
 function fail(err:unknown){setError(err instanceof Error?err.message:"Что-то пошло не так.");setMessage("");}
 async function run(action:()=>Promise<void>){setBusy(true);setError("");setMessage("");try{await action();}catch(err){fail(err);}finally{setBusy(false);}}
 async function submitAuth(event:FormEvent){event.preventDefault();await run(async()=>{if(mode==="signup"){const result=await signUp(email,password);if(result.needsEmailConfirmation){setPendingConfirmation(true);setMessage("Аккаунт создан. Подтверди почту по ссылке из письма, затем войди.");return;}
 setPendingConfirmation(false);}else await signIn(email,password);await refresh();setPassword("");setMessage("Ты вошёл в аккаунт.");});}
 function currentBackup():HabitBackup{const s=useHabitStore.getState();return{habits:s.habits,goals:s.goals,logs:s.logs,recent:s.recent,history:s.history,journal:s.journal};}
 async function restoreCloud(){const result=await downloadBackup();if(!result){setMessage("В облаке пока нет резервной копии.");return;}if(!window.confirm("Заменить текущие данные данными из облака?"))return;const d=result.payload;if(!Array.isArray(d.habits)||!Array.isArray(d.goals)||!d.logs||typeof d.logs!=="object")throw new Error("Облачная копия повреждена.");useHabitStore.setState({habits:d.habits as Habit[],goals:d.goals as Goal[],logs:d.logs,recent:Array.isArray(d.recent)?d.recent:[],history:Array.isArray(d.history)?d.history as HistoryEntry[]:[],journal:d.journal&&typeof d.journal==="object"?d.journal:{}});setSyncDate(new Date(result.updated_at).toLocaleString("ru-RU"));setMessage("Данные восстановлены из облака.");}
 return <section className="mt-3 rounded-card bg-surface p-4 shadow-card">
  <div className="flex items-center gap-2"><UserRound className="size-5 text-stamp"/><h3 className="font-medium text-ink">Аккаунт и Черта PRO</h3></div>
  {!cloudConfigured?<p className="mt-2 text-sm text-muted">Облачный сервис ещё не подключён. Пока можно пользоваться приложением без регистрации.</p>:user?<>
   <div className="mt-3 rounded-xl bg-bg p-3"><p className="font-medium text-ink">{user.email}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted"><ShieldCheck className="size-3.5"/>Аккаунт защищён</p><p className="mt-2 flex items-center gap-1 text-sm">{pro?<><Crown className="size-4 text-stamp"/><strong className="text-stamp">PRO активирован навсегда</strong></>:<span className="text-muted">Бесплатный аккаунт</span>}</p></div>
   {!pro?<form className="mt-3 space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{await activateProCode(code);setPro(true);onProChange?.(true);setCode("");setMessage("Черта PRO активирована навсегда!");});}}><label className="block text-sm text-muted">Код активации PRO<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} autoCapitalize="characters" placeholder="CHERTA-XXXX-XXXX" className="mt-1 h-11 w-full rounded-xl bg-bg px-3 text-base tracking-wider text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp"/></label><button disabled={busy||!code.trim()} className="h-11 w-full rounded-xl bg-stamp text-sm font-medium text-on-stamp disabled:opacity-50"><Crown className="mr-1 inline size-4"/>Активировать код</button></form>:null}
   <div className="mt-3 rounded-xl border border-line p-3"><div className="flex items-center gap-2"><Cloud className="size-4 text-stamp"/><p className="text-sm font-medium text-ink">Облачная синхронизация</p></div><p className="mt-1 text-xs text-muted">Резервная копия привычек, целей, отметок, истории и дневника.</p><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={()=>void run(async()=>{await uploadBackup(currentBackup());setSyncDate(new Date().toLocaleString("ru-RU"));setMessage("Данные сохранены в облаке.");})} className="flex h-10 items-center justify-center gap-1 rounded-xl bg-stamp px-2 text-xs font-medium text-on-stamp disabled:opacity-50"><Cloud className="size-4"/>Сохранить</button><button type="button" disabled={busy} onClick={()=>void run(restoreCloud)} className="flex h-10 items-center justify-center gap-1 rounded-xl border border-line px-2 text-xs font-medium text-ink disabled:opacity-50"><RefreshCw className="size-4"/>Восстановить</button></div>{syncDate?<p className="mt-2 text-[11px] text-muted">Последняя операция: {syncDate}</p>:null}</div>
   <button type="button" disabled={busy} onClick={()=>void run(async()=>{await signOut();setUser(null);setPro(false);onProChange?.(false);setMessage("Ты вышел из аккаунта.");})} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm text-muted"><LogOut className="size-4"/>Выйти из аккаунта</button>
  </>:<form className="mt-3 space-y-3" onSubmit={submitAuth}>
   <div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>setMode("signin")} className={`h-10 rounded-xl text-sm ${mode==="signin"?"bg-stamp text-on-stamp":"bg-bg text-muted"}`}>Вход</button><button type="button" onClick={()=>setMode("signup")} className={`h-10 rounded-xl text-sm ${mode==="signup"?"bg-stamp text-on-stamp":"bg-bg text-muted"}`}>Регистрация</button></div>
   <label className="block text-sm text-muted">Электронная почта<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" className="mt-1 h-11 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp"/></label>
   <label className="block text-sm text-muted">Пароль<input type="password" required minLength={8} autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Минимум 8 символов" className="mt-1 h-11 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp"/></label>
   <button disabled={busy} type="submit" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-stamp text-sm font-medium text-on-stamp disabled:opacity-50"><LogIn className="size-4"/>{mode==="signup"?"Создать аккаунт":"Войти"}</button>
   {mode==="signin"?<button type="button" disabled={busy||!email.trim()} onClick={()=>void run(async()=>{await requestPasswordReset(email);setMessage("Если адрес зарегистрирован, письмо для сброса пароля отправлено.");})} className="w-full text-center text-xs text-stamp">Забыл пароль?</button>:null}
   {(pendingConfirmation||mode==="signup")?<button type="button" disabled={busy||!email.trim()} onClick={()=>void run(async()=>{await resendSignupConfirmation(email);setMessage("Новое письмо отправлено. Открой последнюю ссылку из письма.");})} className="w-full text-center text-xs text-stamp">Отправить письмо повторно</button>:null}
  </form>}
  {error?<p role="alert" className="mt-3 text-sm text-today">{error}</p>:null}{message?<p role="status" className="mt-3 text-sm text-stamp">{message}</p>:null}
  <p className="mt-3 text-[11px] leading-relaxed text-muted">Регистрация необязательна. Без аккаунта основные функции работают локально на устройстве.</p>
 </section>;
}
