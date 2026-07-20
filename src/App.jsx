import React, { useState, useEffect } from 'react'
import { supabase } from './lib/supabase.js'
import AuthPage from './pages/AuthPage.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Painel from './pages/Painel.jsx'

const font = `'Inter', -apple-system, system-ui, sans-serif`

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = carregando
  const [profile, setProfile] = useState(null)
  const [profileLoaded, setProfileLoaded] = useState(false)

  // Escuta mudanças de sessão
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (!session) {
        setProfile(null)
        setProfileLoaded(false)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  // Carrega perfil quando a sessão muda
  useEffect(() => {
    if (!session?.user?.id) return
    setProfileLoaded(false)
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        setProfile(data)
        setProfileLoaded(true)
      })
  }, [session?.user?.id])

  // Carregando sessão ou perfil
  if (session === undefined || (session && !profileLoaded)) {
    return (
      <div style={{
        background: '#0a0b0d', color: '#8b9099', minHeight: '100vh',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font,
      }}>
        Carregando…
      </div>
    )
  }

  if (!session) return <AuthPage />

  const onboardingDone = profile?.accepted_terms && profile?.target_kcal

  if (!onboardingDone) {
    return (
      <Onboarding
        session={session}
        initialProfile={profile}
        onComplete={(updatedProfile) => setProfile(updatedProfile)}
      />
    )
  }

  return (
    <Painel
      session={session}
      profile={profile}
      onLogout={() => supabase.auth.signOut()}
    />
  )
}
