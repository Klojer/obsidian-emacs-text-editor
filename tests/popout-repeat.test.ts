import * as assert from "assert";
import EmacsTextEditorPlugin from "../main";

const plugin: EmacsTextEditorPlugin = Object.create(EmacsTextEditorPlugin.prototype);
plugin.settings = { enableKeyRepeat: true, keyRepeatDelay: 500, keyRepeatInterval: 50, macKeyRescueMode: "off" };
plugin.isInActiveEditor = () => true;
plugin.getKeyId = () => "ctrl+f";
let movements = 0;
plugin.getKeyMoveFunc = () => () => { movements++; };

let delayCallback: (() => void) | undefined;
let repeatCallback: (() => void) | undefined;
const cleared: number[] = [];
const popoutDocument = new EventTarget();
const popout = Object.assign(new EventTarget(), {
	document: popoutDocument,
	setTimeout(callback: () => void) { delayCallback = callback; return 1; },
	setInterval(callback: () => void) { repeatCallback = callback; return 2; },
	clearTimeout(id: number) { cleared.push(id); },
	clearInterval(id: number) { cleared.push(id); },
}) as Window;

Object.assign(plugin, {
	hookedWindows: new WeakSet(),
	currentRepeatTimeouts: new Map(),
	registerDomEvent(target: EventTarget, type: string, handler: EventListener) {
		target.addEventListener(type, handler);
	},
});
Object.assign(globalThis, {
	window: { setTimeout() { throw new Error("repeat used the main window"); } },
});

plugin.hookWindow?.(popout);
plugin.hookWindow?.(popout);
const keydown = Object.assign(new Event("keydown", { cancelable: true }), {
	key: "f", code: "KeyF", ctrlKey: true, altKey: false, metaKey: false,
	shiftKey: false, view: popout,
});
popoutDocument.dispatchEvent(keydown);
assert.strictEqual(movements, 1, "pop-out keydown must move the cursor once");
assert.strictEqual(keydown.defaultPrevented, true);
assert.ok(delayCallback, "repeat delay must use the pop-out window");
delayCallback();
assert.ok(repeatCallback, "repeat interval must use the pop-out window");
repeatCallback();
assert.strictEqual(movements, 2, "holding the key must repeat in the pop-out");
popoutDocument.dispatchEvent(new Event("keyup"));
assert.deepStrictEqual(cleared, [1, 2], "keyup must clear both pop-out timers");
console.log("pop-out key repeat regression passed");

let command = "";
Object.assign(globalThis, { Element: class MainWindowElement {} });
Object.assign(plugin, {
	app: { commands: { executeCommandById(id: string) { command = id; return true; } } },
	manifest: { id: "emacs-text-editor" },
});
plugin.isMacKeyRescueEnabled = () => true;
plugin.rescueCommands = () => new Map([["alt+f", "forward-word"]]);
const composed: KeyboardEvent = Object.assign(Object.create(null), {
	key: "ƒ", code: "KeyF", ctrlKey: false, altKey: true, metaKey: false,
	shiftKey: false, defaultPrevented: false,
	target: { closest: (selector: string) => selector === ".cm-editor" ? {} : null },
	preventDefault() { this.defaultPrevented = true; },
	stopImmediatePropagation() {},
});
plugin.handleComposedKeyRescue(composed);
assert.strictEqual(command, "emacs-text-editor:forward-word", "composed shortcuts must work on pop-out elements");
assert.strictEqual(composed.defaultPrevented, true);
console.log("pop-out composed shortcut regression passed");
