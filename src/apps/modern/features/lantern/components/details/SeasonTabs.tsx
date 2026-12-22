import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useMemo } from 'react';

import globalize from 'lib/globalize';

import PillTabs from '../PillTabs';

interface SeasonTabsProps {
    seasons: BaseItemDto[];
    selectedId?: string;
    onSelect: (seasonId: string) => void;
}

/** A show's seasons as buttons. */
const SeasonTabs: FC<SeasonTabsProps> = ({ seasons, selectedId, onSelect }) => {
    const tabs = useMemo(() => seasons.map(season => ({ id: season.Id!, name: season.Name ?? '' })), [ seasons ]);
    return <PillTabs label={globalize.translate('HeaderSeasons')} tabs={tabs} selectedId={selectedId} onSelect={onSelect} />;
};

export default SeasonTabs;
