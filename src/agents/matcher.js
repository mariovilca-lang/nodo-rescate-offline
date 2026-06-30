import { BaseAgent } from './base-agent.js';

// Lightweight Levenshtein distance for fuzzy matching
function levenshtein(a,b){
  if(a===b) return 0;
  const an=a.length, bn=b.length;
  if(!an) return bn;
  if(!bn) return an;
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

// Simple Spanish-friendly phonetic reduction: strip vowels and repeated chars
function phoneticSpanish(s){
  if(!s) return '';
  // remove accents and non-word
  s = s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  // keep consonants; keep first vowel for readability
  s = s.replace(/[^a-z0-9]/g,'');
  if(s.length<=3) return s;
  const first = s[0];
  const consonants = s.replace(/[aeiou]/g,'');
  const compact = (first + consonants).slice(0,6);
  return compact;
}

export class MatchingAgent extends BaseAgent{
  constructor({nameWeight=0.6,locationWeight=0.25,ageWeight=0.15,threshold=0.55} = {}){
    super('MatchingAgent');
    this.nameWeight = nameWeight;
    this.locationWeight = locationWeight;
    this.ageWeight = ageWeight;
    this.threshold = threshold; // default human_review threshold
  }

  nameSimilarity(a,b){
    if(!a||!b) return 0;
    if(a===b) return 1;
    const lev = levenshtein(a,b);
    const maxl = Math.max(a.length,b.length);
    const score = 1 - (lev/maxl);
    // combine with phonetic similarity boost
    const pA = phoneticSpanish(a), pB=phoneticSpanish(b);
    const phonBoost = pA===pB?0.1:0;
    return Math.max(0, Math.min(1, score + phonBoost));
  }

  locationSimilarity(a,b){
    if(!a||!b) return 0;
    return a===b?1:0; // simple: exact municipio match yields full score
  }

  ageSimilarity(a,b){
    if(a==null || b==null) return 0;
    const diff = Math.abs(a-b);
    if(diff===0) return 1;
    if(diff<=2) return 0.8;
    if(diff<=5) return 0.5;
    return 0;
  }

  // score between 0 and 1
  scoreCandidate(query, candidate){
    const nameS = this.nameSimilarity(query.nombre, candidate.nombre);
    const locS = this.locationSimilarity(query.ubicacion, candidate.ubicacion);
    const ageS = this.ageSimilarity(query.edad, candidate.edad);
    const score = (nameS * this.nameWeight) + (locS * this.locationWeight) + (ageS * this.ageWeight);
    this.log('debug','score', { nameS, locS, ageS, score });
    return score;
  }

  // Given a query and a list of candidates, return scored list above minThreshold
  match(query, candidates, minThreshold=0.0){
    const results = candidates.map(c=>({candidate:c,score:this.scoreCandidate(query,c)}));
    return results.sort((a,b)=>b.score-a.score).filter(r=>r.score>=minThreshold);
  }
}
