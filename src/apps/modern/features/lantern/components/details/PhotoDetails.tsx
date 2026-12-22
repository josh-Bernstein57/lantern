import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { useRefreshDetails } from '../../hooks/useDetailsQueries';
import { useChildren } from '../../hooks/useListQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { getCardImage } from '../../utils/itemImage';
import { PAGE_GUTTER } from '../Billboard';
import ItemRow from '../ItemRow';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';
import { scrollToTop, useTvOpensAtTop } from './tvScroll';

const SORT = [ ItemSortBy.IsFolder, ItemSortBy.SortName ];

/** Lantern's page for a photo: the whole of it, a slideshow from here, and the rest of its album. */
const PhotoDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    useTvOpensAtTop(isTv);
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const { data: siblings } = useChildren(item.ParentId, SORT);
    const others = useMemo(() => siblings?.filter(photo => photo.Id !== item.Id && !photo.IsFolder), [ item.Id, siblings ]);
    const image = useMemo(() => (
        getCardImage(api, item, 'square', Math.min(window.screen.width * (window.devicePixelRatio || 1), 3840))
    ), [ api, item ]);
    const onBack = useCallback(() => {
        void appRouter.back();
    }, []);

    return (
        <DetailsPage title={item.Name}>
            <Box
                component='header'
                {...(isTv && { 'data-scroll-mode-y': 'custom', onFocus: scrollToTop })}
                sx={{ position: 'relative', bgcolor: '#000', color: '#fff', pt: isTv ? TV.safeAreaY : 0, pb: '24px' }}
            >
                {layout === 'mobile' && (
                    <IconButton
                        aria-label={globalize.translate('ButtonBack')}
                        onClick={onBack}
                        sx={{ position: 'absolute', top: '8px', left: '8px', color: '#fff', bgcolor: 'rgba(0, 0, 0, 0.5)', zIndex: 1 }}
                    >
                        <ArrowBackRounded />
                    </IconButton>
                )}
                {image && (
                    <Box
                        component='img'
                        src={image.url}
                        alt={item.Name ?? ''}
                        sx={{ display: 'block', width: '100%', height: isTv ? '64vh' : '70vh', objectFit: 'contain' }}
                    />
                )}
                <Box sx={{ px: PAGE_GUTTER[layout], pt: '16px' }}>
                    <Typography variant='h3' component='h1' sx={{ fontWeight: 700, mb: '12px', overflowWrap: 'anywhere' }}>{item.Name}</Typography>
                    <DetailsActions item={item} playLabel='LanternSlideshow' onUserDataChange={onUserDataChange} onChanged={refresh} />
                </Box>
            </Box>
            <DetailsInfo item={item} />
            <ItemRow
                title={item.Album ? globalize.translate('MoreFromValue', item.Album) : globalize.translate('HeaderPhotoAlbums')}
                items={others}
                shape='landscape'
                context='homevideos'
                onChanged={refresh}
            />
        </DetailsPage>
    );
};

export default PhotoDetails;
