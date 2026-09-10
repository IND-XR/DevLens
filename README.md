# DevLens — React (Vite) + Express Backend

AI-powered code review tool. GitHub repo URL do → quality score + security issues + refactor suggestions milega.

## Structure
```
devlens-backend/     -> Express API (GitHub + AI + Database)
devlens-frontend/     -> Vite + React UI
```

## Local Setup

### 1. Backend
```bash
cd devlens-backend
npm install
cp .env.example .env   # keys daalo
npx prisma migrate dev --name init
npm run dev             # http://localhost:5000
```

### 2. Frontend (naya terminal mein)
```bash
cd devlens-frontend
npm install
cp .env.example .env
npm run dev             # http://localhost:5173
```

## .env mein kya chahiye (backend)
1. **DATABASE_URL** — Supabase se
2. **AI_PROVIDER** — `groq` (recommended, public hosting ke liye free)
3. **GROQ_API_KEY** — console.groq.com se
4. **GITHUB_TOKEN** — github.com/settings/tokens se

## Public Hosting Ke Liye Zaroori Cheezein (already built-in)
- ✅ **Rate limiting**: har IP se din mein max 5 analyses (`routes/analyze.js` mein `express-rate-limit`)
- ✅ **Caching**: same repo 24hr ke andar dobara analyze na ho, DB se saved result mile
- ✅ **Groq default**: hamesha free, kabhi bill nahi aayega

## Deploy Karne Ke Steps
1. **Backend** → Render.com pe naya "Web Service" banao, GitHub repo connect karo, `.env` values daalo (dashboard mein), deploy
2. **Frontend** → Vercel pe naya project banao, `VITE_BACKEND_URL` ko backend ke live URL se set karo, deploy
3. Backend ke `cors()` mein production mein specific frontend domain allow karna better hai (abhi sab allow hai testing ke liye)

## Aage Karna Hai
- [ ] Dashboard page — history/trend dikhana
- [ ] Loading skeleton better banana
- [ ] Rate-limit warning UI mein pehle se dikhana ("3/5 analyses left today")
