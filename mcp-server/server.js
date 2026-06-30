/**
 * Minimal MCP Server exposing a 'match_missing_person' tool.
 * This is a demo Node.js express app. It reimplements the matching logic
 * so it can be used independently by other organizations.
 *
 * Note: This file contains no credentials. Add authentication in production.
 */
const express = require('express');
const bodyParser = require('body-parser');
const app = express();
app.use(bodyParser.json());

// Minimal demo auth: require a Bearer token for sensitive endpoints
function generateToken(len=24){
  return require('crypto').randomBytes(len).toString('hex');
}
const DEMO_TOKEN = process.env.MCP_DEMO_TOKEN || generateToken(12);
if(!process.env.MCP_DEMO_TOKEN){
  console.warn('*** WARNING: MCP_DEMO_TOKEN not set. Using ephemeral demo token:');
  console.warn('*** TOKEN:', DEMO_TOKEN);
  console.warn('*** For persistent token set MCP_DEMO_TOKEN env var before starting the server.');
}

function requireDemoAuth(req,res,next){
  const auth = req.headers.authorization || req.headers.Authorization;
  if(!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing Authorization header' });
  const token = auth.slice(7).trim();
  if(token !== DEMO_TOKEN) return res.status(401).json({ error: 'Invalid token' });
  next();
}

// Simple levenshtein and phonetic utilities (same logic as client)
function levenshtein(a,b){
  if(a===b) return 0;
  const an=a.length, bn=b.length;
  if(!an) return bn; if(!bn) return an;
  const v0 = new Array(bn+1).fill(0).map((_,i)=>i);
  const v1 = new Array(bn+1).fill(0);
  for(let i=0;i<an;i++){
    v1[0]=i+1;
    for(let j=0;j<bn;j++){
      const cost = a[i]===b[j]?0:1;
      v1[j+1]=Math.min(v1[j]+1, v0[j+1]+1, v0[j]+cost);
    }
    for(let k=0;k<=bn;k++) v0[k]=v1[k];
  }
  return v1[bn];
}
function phoneticSpanish(s){
  if(!s) return '';
  s = s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  s = s.replace(/[^a-z0-9]/g,'');
  if(s.length<=3) return s;
  const first = s[0];
  const consonants = s.replace(/[aeiou]/g,'');
  return (first + consonants).slice(0,6);
}

function nameSimilarity(a,b){
  if(!a||!b) return 0;
  if(a===b) return 1;
  const lev = levenshtein(a,b);
  const maxl = Math.max(a.length,b.length);
  const score = 1 - (lev/maxl);
  const pA=phoneticSpanish(a), pB=phoneticSpanish(b);
  return Math.max(0, Math.min(1, score + (pA===pB?0.1:0)));
}

function scoreCandidate(query,candidate,weights={name:0.6,loc:0.25,age:0.15}){
  const nameS = nameSimilarity(query.nombre,candidate.nombre);
  const locS = (query.ubicacion && candidate.ubicacion && query.ubicacion===candidate.ubicacion)?1:0;
  let ageS = 0;
  if(query.edad!=null && candidate.edad!=null){
    const diff = Math.abs(query.edad-candidate.edad);
    ageS = diff===0?1:diff<=2?0.8:diff<=5?0.5:0;
  }
  return (nameS*weights.name)+(locS*weights.loc)+(ageS*weights.age);
}

/**
 * POST /match
 * Body: { query: { nombre, edad, ubicacion }, candidates: [ {id, nombre, edad, ubicacion} ] }
 * Response: { matches: [ { candidate, score, verdict } ] }
 */
app.post('/match', (req,res)=>{
  const { query, candidates } = req.body;
  if(!query || !Array.isArray(candidates)) return res.status(400).json({error:'invalid input'});
  const scored = candidates.map(c=>({ candidate: c, score: scoreCandidate(query,c) }));
  scored.sort((a,b)=>b.score-a.score);
  // simple verifier thresholds
  const auto_notify = 0.85, human_review = 0.55;
  const matches = scored.map(s=>({ candidate:s.candidate, score:s.score, verdict: s.score>=auto_notify? 'auto_notify' : s.score>=human_review? 'human_review':'discard' }));
  res.json({ matches });
});

// Minimal sync endpoint to accept outbox items from clients during Background Sync
app.post('/sync', requireDemoAuth, (req, res) => {
  const { action, payload } = req.body || {};
  // For demo, simply log and acknowledge. In production this should validate and store.
  console.log('Sync received:', action, 'payload keys:', payload && Object.keys(payload));
  return res.json({ ok: true, received: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log('MCP Server listening on', PORT));
