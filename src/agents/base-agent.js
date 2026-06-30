// BaseAgent: provides uniform logging and lifecycle helpers for agents
export class BaseAgent {
  constructor(name){
    this.name = name || 'BaseAgent';
  }
  log(level, ...args){
    const prefix = `[${this.name}]`;
    if(level==='debug') console.debug(prefix, ...args);
    else if(level==='warn') console.warn(prefix, ...args);
    else console.log(prefix, ...args);
  }
}
