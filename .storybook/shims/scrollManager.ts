/**
 * Storybook stand-in for src/components/scrollManager, which focusManager imports. The real module pulls in
 * layoutManager and the app host; focusManager only asks whether TV smooth-scrolling is on.
 */
export default {
    isEnabled: () => false
};
