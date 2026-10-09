/** A small reminder of the keyboard shortcuts. */
export function KeyMap() {
  return (
    <dl className="keymap" aria-label="Keyboard shortcuts">
      <div>
        <dt>
          <kbd>U</kbd> <kbd>D</kbd> <kbd>L</kbd> <kbd>R</kbd> <kbd>F</kbd> <kbd>B</kbd>
        </dt>
        <dd>turn clockwise</dd>
      </div>
      <div>
        <dt>
          <kbd>Shift</kbd> + letter
        </dt>
        <dd>counterclockwise</dd>
      </div>
      <div>
        <dt>
          letter, then <kbd>2</kbd>
        </dt>
        <dd>half turn</dd>
      </div>
      <div>
        <dt>
          <kbd>Backspace</kbd>
        </dt>
        <dd>undo (the counter does not go back)</dd>
      </div>
    </dl>
  );
}
