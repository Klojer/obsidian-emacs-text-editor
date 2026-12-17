import * as assert from "assert";
import { EditorSelection } from "@codemirror/state";
import EmacsTextEditorPlugin from "../main";

const plugin: EmacsTextEditorPlugin = Object.create(EmacsTextEditorPlugin.prototype);
plugin.disableSelectionWhenPossible = false;
plugin.getCurrentSelectionStart = () => ({ line: 0, ch: 0 });

const start = EditorSelection.range(0, 75, 12);
const results: EditorSelection[] = [];
const editor = Object.assign(Object.create(null), { posToOffset: () => 0 });
const view = Object.assign(Object.create(null), {
	state: { selection: { main: start } },
	moveVertically(cursor: typeof start) {
		const head = cursor.assoc === -1 ? 75 : 148;
		return EditorSelection.cursor(head, -1, undefined, cursor.goalColumn);
	},
	dispatch(spec: { selection: EditorSelection }) {
		results.push(spec.selection);
	},
});

plugin.moveVerticallyDirect(editor, view, true);
assert.strictEqual(results.length, 1, "vertical movement must dispatch a selection");
assert.strictEqual(results[0].main.head, 148, "wrapped-line movement must advance");
assert.strictEqual(results[0].main.anchor, 0, "movement must preserve the mark");
assert.strictEqual(results[0].main.goalColumn, 12, "movement must preserve the goal column");
console.log("vertical navigation regression passed");

plugin.getCurrentSelectionStart = () => undefined;
view.state.selection.main = EditorSelection.cursor(75, 1, undefined, 12);
plugin.moveVerticallyDirect(editor, view, true);
assert.strictEqual(results.length, 2, "vertical movement must dispatch a cursor");
assert.strictEqual(results[1].main.head, 148);
assert.strictEqual(results[1].main.goalColumn, 12, "cursor movement must preserve the goal column");
console.log("vertical goal-column regression passed");
