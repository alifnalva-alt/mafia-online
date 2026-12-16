'use client';

import { FormEvent, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type Player = { user_id: string; nickname: string; online: boolean };

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('برای شروع، حساب بساز یا وارد حساب خودت شو.');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setJoined(false);
      setPlayers([]);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    let active = true;
    supabase.from('profiles').select('nickname').eq('id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (data?.nickname) setNickname(data.nickname);
        else if (error) setStatus('حسابت ساخته شده؛ نام نمایشی‌ات را ثبت کن.');
      });
    return () => { active = false; };
  }, [session?.user.id]);

  useEffect(() => {
    if (!supabase || !joined || !roomCode.trim() || !session?.user) return;
    const channel = supabase.channel(`room:${roomCode}`, {
      config: { presence: { key: session.user.id } }
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const rows = Object.values(state).flat() as Array<{ user_id: string; nickname: string }>;
        setPlayers(rows.map(p => ({ user_id: p.user_id, nickname: p.nickname, online: true })));
      })
      .subscribe(async s => {
        if (s === 'SUBSCRIBED') {
          await channel.track({ user_id: session.user.id, nickname: nickname || session.user.email || 'بازیکن' });
          setStatus('به کانال آنلاین وصل شدی. این بخش فعلاً نمایش حضور زنده است؛ ورود رسمی به اتاق در مرحله بعد تکمیل می‌شود.');
        }
      });
    return () => { void supabase.removeChannel(channel); };
  }, [joined, roomCode, nickname, session?.user.id]);

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) { setStatus('تنظیمات اتصال Supabase در فایل .env.local کامل نیست.'); return; }
    if (!email.trim() || password.length < 6) {
      setStatus('ایمیل معتبر و رمز عبور حداقل ۶ حرفی وارد کن.');
      return;
    }
    setBusy(true);
    setStatus('در حال بررسی اطلاعات...');
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (data.session) {
          setSession(data.session);
          setStatus('حساب ساخته شد. حالا نام نمایشی‌ات را ثبت کن.');
        } else {
          setStatus('حساب ثبت شد. ایمیلت را برای تأیید باز کن؛ بعد از تأیید، از بخش ورود وارد شو.');
          setAuthMode('login');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setSession(data.session);
        setStatus('با موفقیت وارد شدی.');
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'مشکلی در ورود یا ثبت‌نام پیش آمد.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    if (!supabase || !session?.user) return;
    const clean = nickname.trim();
    if (clean.length < 2 || clean.length > 24) {
      setStatus('نام نمایشی باید بین ۲ تا ۲۴ نویسه باشد.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id, nickname: clean
    }, { onConflict: 'id' });
    setBusy(false);
    setStatus(error ? `ذخیره ناموفق بود: ${error.message}` : 'نام نمایشی ذخیره شد.');
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setNickname('');
    setRoomCode('');
    setStatus('از حساب خارج شدی.');
  }

  function enterRoom() {
    if (!session?.user) { setStatus('اول وارد حساب خودت شو.'); return; }
    if (!nickname.trim()) { setStatus('اول نام نمایشی‌ات را ذخیره کن.'); return; }
    if (!roomCode.trim()) { setStatus('کد اتاق را وارد کن.'); return; }
    setJoined(true);
  }

  return <main className="shell">
    <header>
      <div className="crown">♛</div>
      <p className="eyebrow">REALTIME SOCIAL GAME</p>
      <h1>مافیا <span>آنلاین</span></h1>
      <p className="sub">یک شهر، چند بازیکن، یک بازی زنده</p>
    </header>

    {!supabase ? <section className="panel"><h2>اتصال به سرور کامل نیست</h2><p className="status">اطلاعات پروژه Supabase را در فایل .env.local قرار بده و برنامه را دوباره اجرا کن.</p></section> :
    !session ? <section className="panel">
      <div className="tabs">
        <button type="button" className={authMode === 'signup' ? 'tab active' : 'tab'} onClick={() => {setAuthMode('signup'); setStatus('برای ساخت حساب، ایمیل و رمز عبور را وارد کن.');}}>ساخت حساب</button>
        <button type="button" className={authMode === 'login' ? 'tab active' : 'tab'} onClick={() => {setAuthMode('login'); setStatus('با حساب قبلی‌ات وارد شو.');}}>ورود</button>
      </div>
      <h2>{authMode === 'signup' ? 'ساخت حساب بازیکن' : 'ورود به حساب'}</h2>
      <form onSubmit={handleAuth}>
        <label>ایمیل</label>
        <input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/>
        <label>رمز عبور</label>
        <input type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="حداقل ۶ نویسه"/>
        <button disabled={busy} type="submit">{busy ? 'لطفاً صبر کن...' : authMode === 'signup' ? 'ساخت حساب' : 'ورود به بازی'}</button>
      </form>
      <p className="status">{status}</p>
      <p className="hint">رمز عبورت را با هیچ‌کس به اشتراک نگذار.</p>
    </section> :
    <>
      <section className="panel">
        <div className="account-row"><div><span className="eyebrow">حساب بازیکن</span><b className="email">{session.user.email}</b></div><button className="signout" onClick={signOut}>خروج</button></div>
        <h2>پروفایل بازیکن</h2>
        <label>نام نمایشی</label>
        <input value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="اسم یا لقب..." maxLength={24}/>
        <button onClick={saveProfile} disabled={busy}>ذخیره پروفایل</button>
        <p className="status">{status}</p>
      </section>
      <section className="panel">
        <h2>ورود به لابی</h2>
        <label>کد اتاق</label>
        <input value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="کد اتاق..." maxLength={12}/>
        <button onClick={enterRoom}>اتصال به حضور آنلاین</button>
        <p className="status">توجه: فعلاً این دکمه فقط حضور آنلاین را آزمایش می‌کند؛ ساخت اتاق و عضویت واقعی هنوز پیاده‌سازی نشده است.</p>
      </section>
      <section className="panel">
        <div className="row"><h2>بازیکنان آنلاین</h2><span className="count">{players.length}</span></div>
        {players.length ? <div className="players">{players.map((p,i)=><div className="player" key={p.user_id+i}><div className="avatar">{(p.nickname || '?').slice(0,1)}</div><div><b>{p.nickname}</b><small>آنلاین</small></div><i/></div>)}</div> : <p className="empty">هنوز بازیکنی در این لابی نمایش داده نشده.</p>}
      </section>
    </>}
    <footer>نسخه در حال ساخت • حساب کاربری و پروفایل</footer>
  </main>;
}
