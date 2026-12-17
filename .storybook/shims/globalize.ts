/**
 * Storybook stand-in for src/lib/globalize. The real module imports user settings, which pull in the server
 * connection and legacy dialogs; components only need `translate`, so this reads the English strings directly.
 */
import strings from '../../src/strings/en-us.json';

const dictionary = strings as Record<string, string>;

function translate(key: string, ...args: unknown[]): string {
    let value = dictionary[key] ?? key;
    args.forEach((arg, i) => {
        value = value.split(`{${i}}`).join(String(arg));
    });
    return value;
}

export default {
    translate,
    getIsRTL: () => false,
    getCurrentLocale: () => 'en-us'
};
