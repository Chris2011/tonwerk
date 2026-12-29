/** Whether a key pressed is for the editor – not for a field that is typed in, a list, a dialog, or a shortcut. */
export function forEditor(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement;
  if (event.ctrlKey || event.metaKey || event.altKey || target.closest('select, textarea, dialog')) {
    return false;
  }
  // a length just chosen: letters and digits write, arrows and space still choose
  const choice = target.closest('input[type="radio"], input[type="checkbox"]');
  return choice ? !event.key.startsWith('Arrow') && event.key !== ' ' : !target.closest('input');
}
