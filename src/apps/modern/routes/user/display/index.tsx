import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import DisplaySettingsForm from 'apps/modern/features/preferences/components/DisplaySettingsForm';

const LanternSettings = lazy(() => import('../../../features/lantern/settings/LanternSettings'));

/** Lantern's settings with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <DisplaySettingsForm />;
    return (
        <Suspense fallback={null}>
            <LanternSettings section='display' />
        </Suspense>
    );
};

export default Route;
