import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo } from 'react';

import { useLayoutMode, VirtualMediaGrid } from 'components/ui';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { useRefreshDetails } from '../../hooks/useDetailsQueries';
import { useChildren } from '../../hooks/useListQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { type CollectionGroup, groupCollection, withBorrowedBackdrop } from '../../utils/collection';
import { PAGE_GUTTER } from '../Billboard';
import ItemCard from '../ItemCard';
import DetailsActions from './DetailsActions';
import DetailsHero from './DetailsHero';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';

const getKey = (item: BaseItemDto) => item.Id!;

/** One kind of thing in the collection: all of it, as a grid. */
const Group: FC<CollectionGroup & { collectionId: string; onChanged: () => void }> = ({ title, shape, items, collectionId, onChanged }) => {
    const layout = useLayoutMode();
    const label = globalize.translate(title);
    const renderItem = useCallback((item: BaseItemDto) => (
        <ItemCard item={item} shape={shape} collectionId={collectionId} onChanged={onChanged} />
    ), [ collectionId, onChanged, shape ]);

    return (
        <Box component='section' sx={{ px: layout === 'tv' ? TV.safeAreaX : PAGE_GUTTER[layout], py: '16px' }}>
            <Typography variant={layout === 'mobile' ? 'h4' : 'h3'} component='h2' sx={{ fontWeight: 700, mb: '16px' }}>{label}</Typography>
            <VirtualMediaGrid aria-label={label} items={items} getKey={getKey} shape={shape} renderItem={renderItem} />
        </Box>
    );
};

/** Lantern's page for a collection: its artwork and buttons, then everything in it, by kind. */
const CollectionDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const { data: items } = useChildren(item.Id);
    const groups = useMemo(() => groupCollection(items ?? []), [ items ]);
    const heroItem = useMemo(() => withBorrowedBackdrop(item, items ?? []), [ item, items ]);
    const facts = useMemo(() => (items?.length ? [ globalize.translate('ItemCount', items.length) ] : []), [ items ]);

    return (
        <DetailsPage title={item.Name}>
            <DetailsHero item={heroItem} badges={[]} extraFacts={facts}>
                <DetailsActions item={item} canShuffle onUserDataChange={onUserDataChange} onChanged={refresh} />
            </DetailsHero>
            <DetailsInfo item={item} />
            {groups.map(group => <Group key={group.title} {...group} collectionId={item.Id!} onChanged={refresh} />)}
            {items?.length === 0 && (
                <Typography sx={{ px: '4vw', py: '32px', color: 'text.secondary' }}>{globalize.translate('LanternEmptyCollection')}</Typography>
            )}
        </DetailsPage>
    );
};

export default CollectionDetails;
