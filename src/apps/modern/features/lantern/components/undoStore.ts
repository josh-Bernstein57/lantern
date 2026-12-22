/** A message at the bottom of the screen with a way back. */
export interface UndoMessage {
    text: string;
    undo: () => void;
}

type Listener = (message: UndoMessage) => void;
let listener: Listener | undefined;

export const setUndoListener = (next: Listener | undefined) => {
    listener = next;
};

/** Says what was just done, with an Undo button that the remote starts on. */
export const showUndo = (text: string, undo: () => void) => listener?.({ text, undo });
