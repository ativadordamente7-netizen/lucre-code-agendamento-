# LUCRE CODE — Publicar na Vercel (via GitHub)

## Configuração do Firebase (já feita no código)
- Projeto: `lucrecode-agenda-inteligente`
- Banco: `(default)` (Firestore, região southamerica-east1)
- Login: somente por link enviado ao e-mail (sem senha)
- E-mail autorizado: `ativadordamente7@gmail.com` (definido em `src/types/agenda.ts` e nas regras)

## 1. Firebase Console
1. Authentication → Sign-in method → **Email/Password** → ligar **Email link (passwordless sign-in)** → Save.
2. Authentication → Settings → **Authorized domains** → adicionar o domínio da Vercel (ex.: `seu-projeto.vercel.app`).
3. Firestore Database → criar o banco (modo produção, southamerica-east1).
4. Firestore → Rules → colar o conteúdo de `firestore.rules` → Publish.

## 2. Vercel
- Projeto importado do GitHub. Framework: Vite (detectado automaticamente).
- Build: `npm run build` · Output: `dist` · Nenhuma variável de ambiente é obrigatória.
- Depois de qualquer alteração no GitHub, a Vercel faz o deploy sozinha.

## 3. Notificações
- Com o app aberto: lembretes automáticos pelo navegador (ative em "Central de Notificações").
- Com o navegador fechado (Web Push): precisa da chave VAPID em Firebase Console → Project settings → Cloud Messaging → Web Push certificates, colada na Central de Notificações, e das Cloud Functions (plano Blaze).
