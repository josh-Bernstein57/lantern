import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Typography from '@mui/material/Typography';
import React, { type FC, useMemo } from 'react';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { getDisplayDuration } from 'scripts/datetime';

import { useRefreshDetails } from '../../hooks/useDetailsQueries';
import { useCanEditPlaylist, usePlaylistItems } from '../../hooks/useListQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { getTotalTicks } from '../../utils/music';
import { PAGE_GUTTER } from '../Billboard';
import CoverHero from './CoverHero';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';
import PlaylistItems from './PlaylistItems';

/** Lantern's page for a playlist: its cover and buttons, then what's in it, which can be put in another order. */
const PlaylistDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const layout = useLayoutMode();
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const { data: items } = usePlaylistItems(item.Id);
    const canEdit = useCanEditPlaylist(item.Id);

    const facts = useMemo(() => {
        if (!items?.length) return [];
        const total = getTotalTicks(items);
        return [ globalize.translate('ItemCount', items.length), ...(total ? [ getDisplayDuration(total) ] : []) ];
    }, [ items ]);

    return (
        <DetailsPage title={item.Name}>
            <CoverHero item={item} extraFacts={facts}>
                <DetailsActions item={item} canShuffle onUserDataChange={onUserDataChange} onChanged={refresh} />
            </CoverHero>
            <DetailsInfo item={item} />
            {items && items.length > 0 && <PlaylistItems playlistId={item.Id!} items={items} canEdit={canEdit} onChanged={refresh} />}
            {items?.length === 0 && (
                <Typography sx={{ px: PAGE_GUTTER[layout], py: '32px', color: 'text.secondary' }}>
                    {globalize.translate('LanternEmptyPlaylist')}
                </Typography>
            )}
        </DetailsPage>
    );
};

export default PlaylistDetails;
