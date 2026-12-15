// Waits for a task on the PC, then says how it went. Pressing Cancel is not an error.
export async function report(notify, task, doneText) {
  const r = await task;
  if (r.ok) notify(doneText);
  else if (r.error !== "Cancelled") notify(r.error ?? "That didn't work", true);
  return r;
}
