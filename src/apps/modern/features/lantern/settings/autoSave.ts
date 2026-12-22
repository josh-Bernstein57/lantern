/** Long enough to click through several options, or type a value, in one save. */
export const AUTO_SAVE_DELAY = 700;

/** Buttons that change a form without a change event: moving a library up or down the home screen's order. */
const CHANGING_BUTTONS = '.btnViewItemMove';

/**
 * Calls `save` shortly after the person changes something in `form`. The forms also fire change events while they
 * load, so nothing counts until a key or pointer was used in it. Returns a function that stops, saving first if a
 * change was still waiting.
 */
export function startAutoSave(form: HTMLElement, save: () => void) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isTouched = false;

    const flush = () => {
        clearTimeout(timer);
        timer = undefined;
        save();
    };
    const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(flush, AUTO_SAVE_DELAY);
    };
    const onTouched = () => {
        isTouched = true;
    };
    const onChange = (event: Event) => {
        // A preview switch, not a setting
        if (isTouched && !(event.target as Element).matches('.chkPreview')) schedule();
    };
    const onClick = (event: Event) => {
        if ((event.target as Element).closest(CHANGING_BUTTONS)) schedule();
    };

    form.addEventListener('pointerdown', onTouched, true);
    form.addEventListener('keydown', onTouched, true);
    form.addEventListener('change', onChange);
    form.addEventListener('click', onClick);

    return () => {
        form.removeEventListener('pointerdown', onTouched, true);
        form.removeEventListener('keydown', onTouched, true);
        form.removeEventListener('change', onChange);
        form.removeEventListener('click', onClick);
        if (timer) flush();
    };
}
