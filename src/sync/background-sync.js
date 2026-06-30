import { getOutboxItems, deleteOutboxItem, updateOutboxItem } from '../db/indexeddb.js';

// Attempts to send outbox items to remote when connectivity is available.
// Implements per-item retry metadata and does not remove items until confirmed.
export async function trySyncWithServer(sendFn){
  const items = await getOutboxItems();
  const summary = { sent: [], failed: [], needsReview: [] };

  for(const it of items){
    // Ensure idempotent payload: include report uuid if available
    const payload = Object.assign({}, it.payload || {});
    if(!payload.id){
      // fallback to use the outbox auto-id as client identifier
      payload.id = payload.id || (`outbox-${it.id}`);
    }

    try{
      const toSend = { action: it.action, payload };
      const res = await sendFn(toSend);
      // on success delete the outbox item
      await deleteOutboxItem(it.id);
      summary.sent.push({ id: it.id, res });
    }catch(e){
      // failed — increment retryCount and update lastAttemptAt
      const newRetry = (Number(it.retryCount) || 0) + 1;
      const updates = { retryCount: newRetry, lastAttemptAt: new Date().toISOString() };
      if(newRetry >= 5){
        updates.needsManualReview = true;
      }
      await updateOutboxItem(it.id, updates);
      if(updates.needsManualReview) summary.needsReview.push({ id: it.id, error: String(e) });
      else summary.failed.push({ id: it.id, error: String(e) });
    }
  }

  return summary;
}
