// Props that make a clickable <div>/<span> work from the keyboard and read as a button to a screen
// reader, with no change to how it looks: Tab reaches it, Enter or Space clicks it. Keys pressed on a
// control inside it are left to that control. The focus ring is one rule in Styles.js (:focus-visible).
export function pressable(onPress, label) {
  if (!onPress) return {};
  return {
    role: 'button',
    tabIndex: 0,
    onClick: onPress,
    onKeyDown: (e) => {
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (!e.repeat) e.currentTarget.click();
    },
    ...(label ? { 'aria-label': label } : {}),
  };
}
