import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useCallback, useMemo } from 'react';

import itemContextMenu from 'components/itemContextMenu';
import { appRouter } from 'components/router/appRouter';
import { CARD_WIDTH, type CardShape, MediaCard, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import * as userSettings from 'scripts/settings/userSettings';

import { getCardImage } from '../utils/itemImage';
import { getCardText, getPlayState } from '../utils/itemText';

export interface ItemCardProps {
    item: BaseItemDto;
    shape: CardShape;
    /** Called after the item's menu changed it (marked played, favourited, deleted…), to refetch the row. */
    onChanged?: () => void;
    /** Show an episode's own still rather than its series artwork. Defaults to the user's display setting. */
    preferEpisodeImage?: boolean;
    /** Where the card is, passed on to the item's page (its library's collection type, or Home). */
    context?: string;
}

/** Sharp on high-density screens without fetching images far bigger than the card. */
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);

/** A `MediaCard` for a server item: its artwork, title, progress, link to its page and its action menu. */
const ItemCard: FC<ItemCardProps> = ({ item, shape, onChanged, preferEpisodeImage, context = 'home' }) => {
    const { api, user } = useApi();
    const layout = useLayoutMode();
    const width = CARD_WIDTH[layout][shape];

    const image = useMemo(() => getCardImage(api, item, shape, width * pixelRatio(), {
        preferEpisodeImage: preferEpisodeImage ?? userSettings.useEpisodeImagesInNextUpAndResume()
    }), [ api, item, preferEpisodeImage, shape, width ]);
    const { title, subtitle } = getCardText(item);
    const { progress, played } = getPlayState(item);
    const href = useMemo(() => appRouter.getRouteUrl(item, { context }), [ context, item ]);
    const blurhash = userSettings.enableBlurhash() ? image?.blurhash : undefined;

    const onMenuClick = useCallback((anchor: HTMLElement) => {
        if (!user) return;
        itemContextMenu.show({
            item,
            user,
            positionTo: anchor,
            play: true,
            queue: true,
            playAllFromHere: false,
            queueAllFromHere: false
        })
            .then((result: { updated?: boolean; deleted?: boolean }) => {
                if (result.updated || result.deleted) onChanged?.();
            })
            // The menu rejects when it's dismissed
            .catch(() => { /* no-op */ });
    }, [ item, onChanged, user ]);

    return (
        <MediaCard
            title={title}
            subtitle={subtitle}
            shape={shape}
            imageUrl={image?.url}
            blurhash={blurhash}
            progress={progress}
            played={played}
            href={href}
            onMenuClick={onMenuClick}
        />
    );
};

export default ItemCard;
