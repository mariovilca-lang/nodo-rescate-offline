import { BaseAgent } from './base-agent.js';

// VerifierAgent: decides action based on score thresholds
export class VerifierAgent extends BaseAgent{
  constructor({auto_notify=0.85, human_review=0.55} = {}){
    super('VerifierAgent');
    // Conservative auto_notify threshold because false positives have high emotional cost
    this.auto_notify_threshold = auto_notify;
    this.human_review_threshold = human_review;
  }

  decide(score){
    // higher than auto_notify => notify automatically
    if(score >= this.auto_notify_threshold) return { decision: 'auto_notify', score };
    if(score >= this.human_review_threshold) return { decision: 'human_review', score };
    return { decision: 'discard', score };
  }
}
