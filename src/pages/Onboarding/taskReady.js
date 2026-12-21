export function taskReady(task) {
  if (task.kind==='read') return task.checked;
  if (task.kind==='response') return !!task.note.trim();
  return task.checked && task.files.length===(task.kind==='proof'?2:1);
}
