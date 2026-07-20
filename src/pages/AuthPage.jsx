import React, { useState } from 'react'
import { supabase } from '../lib/supabase.js'

const C = {
  bg: "#0a0b0d", panel: "#131519", panel2: "#1a1d23", line: "#262a31",
  text: "#e8eaed", dim: "#8b9099", accent: "#6ee7b7", danger: "#f87171",
}
const font = `'Inter', -apple-system, system-ui, sans-serif`
const display = `'Space Grotesk', 'Inter', sans-serif`

function translateError(msg) {
  if (msg.includes('Invalid login credentials'))          return 'E-mail ou senha incorretos.'
  if (msg.includes('User already registered') || msg.includes('already been registered'))
    return 'Este e-mail já está cadastrado. Faça login.'
  if (msg.includes('Password should be at least'))        return 'A senha deve ter pelo menos 6 caracteres.'
  if (msg.includes('Unable to validate email'))           return 'E-mail inválido.'
  if (msg.includes('Email not confirmed'))                return 'Confirme seu e-mail antes de entrar.'
  if (msg.includes('Rate limit') || msg.includes('email rate limit exceeded'))
    return 'Muitas tentativas. Aguarde alguns minutos.'
  if (msg.includes('Network'))                            return 'Sem conexão. Verifique a internet.'
  return msg
}

export default function AuthPage() {
  const [mode, setMode]       = useState('login')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [success, setSuccess] = useState('')

  const switchMode = (m) => { setMode(m); setError(''); setSuccess('') }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setSuccess('Conta criada! Verifique seu e-mail para confirmar o cadastro.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        // onAuthStateChange no App.jsx vai pegar a sessão
      }
    } catch (err) {
      setError(translateError(err.message))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      background: C.bg, color: C.text, minHeight: '100dvh', fontFamily: font,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '24px 20px',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        input { font-family: inherit; }
        ::placeholder { color: #565b63; }
      `}</style>

      <div style={{ width: '100%', maxWidth: 400 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{ fontSize: 44, marginBottom: 8 }}>⬡</div>
          <h1 style={{ fontFamily: display, fontSize: 30, fontWeight: 700, margin: 0 }}>FitApp</h1>
          <p style={{ color: C.dim, fontSize: 14, margin: '6px 0 0' }}>Seu plano de treino e dieta</p>
        </div>

        {/* Toggle login/cadastro */}
        <div style={{ display: 'flex', gap: 6, background: C.panel2, padding: 4, borderRadius: 12, marginBottom: 24 }}>
          {[['login', 'Entrar'], ['signup', 'Criar conta']].map(([k, l]) => (
            <button
              key={k}
              onClick={() => switchMode(k)}
              style={{
                flex: 1, padding: '11px 4px', borderRadius: 9, border: 'none',
                background: mode === k ? C.accent : 'transparent',
                color: mode === k ? '#06251a' : C.dim,
                fontWeight: 600, fontSize: 14, cursor: 'pointer',
              }}
            >{l}</button>
          ))}
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="E-mail"
            required
            autoComplete="email"
            style={inputSt}
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder={mode === 'signup' ? 'Senha (mínimo 6 caracteres)' : 'Senha'}
            required
            minLength={6}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            style={inputSt}
          />

          {error && (
            <div style={{
              background: '#2a1416', border: `1px solid ${C.danger}`, borderRadius: 10,
              padding: '12px 14px', fontSize: 13, color: C.danger, lineHeight: 1.5,
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              background: '#0f2a1f', border: `1px solid ${C.accent}`, borderRadius: 10,
              padding: '12px 14px', fontSize: 13, color: C.accent, lineHeight: 1.5,
            }}>{success}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              background: C.accent, color: '#06251a', border: 'none', borderRadius: 12,
              padding: '14px', fontWeight: 700, fontSize: 15,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1, marginTop: 4,
            }}
          >
            {loading ? 'Aguardando…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        {/* Disclaimer */}
        <p style={{
          textAlign: 'center', color: C.dim, fontSize: 12, marginTop: 28, lineHeight: 1.6,
        }}>
          Este app é uma ferramenta de organização e educação —{' '}
          <b style={{ color: C.text }}>não substitui orientação médica ou nutricional</b>.
        </p>
      </div>
    </div>
  )
}

const inputSt = {
  width: '100%',
  background: '#1a1d23',
  border: '1px solid #262a31',
  color: '#e8eaed',
  borderRadius: 11,
  padding: '13px 14px',
  fontSize: 15,
  outline: 'none',
}
