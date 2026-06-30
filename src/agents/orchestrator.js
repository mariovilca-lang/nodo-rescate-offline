import { BaseAgent } from './base-agent.js';
import { MatchingAgent } from './matcher.js';
import { VerifierAgent } from './verifier.js';

// OrchestratorAgent: coordinates normalization, matching and verification
export class OrchestratorAgent extends BaseAgent{
  constructor({matchingConfig, getLocalCandidates, onDecision} = {}){
    super('OrchestratorAgent');
    this.matcher = new MatchingAgent(matchingConfig);
    this.verifier = new VerifierAgent();
    // dependencies injected for testability / decoupling
    this.getLocalCandidates = getLocalCandidates; // async function returning candidate reports
    this.onDecision = onDecision || (async ()=>{}); // callback when a decision is made
  }

  async processReport(normalizedReport){
    this.log('debug','Processing report', normalizedReport);
    const candidates = await this.getLocalCandidates(normalizedReport.ubicacion, normalizedReport.tipo=== 'desaparecido' ? 'encontrado' : 'desaparecido');
    const matches = this.matcher.match(normalizedReport, candidates, 0.0);
    const results = [];
    for(const m of matches){
      const verdict = this.verifier.decide(m.score);
      results.push({ candidate: m.candidate, score: m.score, verdict: verdict.decision });
      await this.onDecision({report: normalizedReport, candidate: m.candidate, score:m.score, decision:verdict.decision});
    }
    return results;
  }
}
