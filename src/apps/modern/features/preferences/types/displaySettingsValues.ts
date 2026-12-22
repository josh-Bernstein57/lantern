export interface DisplaySettingsValues {
    customCss: string;
    dashboardTheme: string;
    dateTimeLocale: string;
    disableCustomCss: boolean;
    displayMissingEpisodes: boolean;
    enableBlurHash: boolean;
    enableFasterAnimation: boolean;
    enableItemDetailsBanner: boolean;
    enableLibraryBackdrops: boolean;
    enableLibraryThemeSongs: boolean;
    enableLibraryThemeVideos: boolean;
    enableRewatchingInNextUp: boolean;
    episodeImagesInNextUp: boolean;
    /** Lantern: Continue Watching and Next Up as one row. */
    joinWatchRows: boolean;
    language: string;
    /** This device uses the Lantern interface (beta). Stored per device, like the layout. */
    lanternInterface: boolean;
    layout: string;
    libraryPageSize: number;
    maxDaysForNextUp: number;
    screensaver: string;
    screensaverTime: number;
    backdropScreensaverInterval: number;
    slideshowInterval: number;
    /** Lantern: hides pictures, names and synopses of episodes not started. */
    spoilerGuard: boolean;
    theme: string;
}
