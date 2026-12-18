import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import LiveTvRounded from '@mui/icons-material/LiveTvRounded';
import MusicNoteRounded from '@mui/icons-material/MusicNoteRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import React, { type FC, useCallback, useMemo, useState } from 'react';

import itemContextMenu from 'components/itemContextMenu';
import { appRouter } from 'components/router/appRouter';
import { CARD_WIDTH, type CardShape, HoverPreview, MediaCard, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import * as userSettings from 'scripts/settings/userSettings';

import { getCardImage } from '../utils/itemImage';
import { getCardText, getPlayState, getSeasonEpisodeText } from '../utils/itemText';
import { getAiredPercent, isRecordingNow } from '../utils/liveTv';
import { hasPreview } from '../utils/preview';
import ItemPreview from './ItemPreview';

export interface ItemCardProps {
    item: BaseItemDto;
    shape: CardShape;
    /** Called after the item's menu changed it (marked played, favourited, deleted…), to refetch the row. */
    onChanged?: () => void;
    /** Show an episode's own still rather than its series artwork. Defaults to the user's display setting. */
    preferEpisodeImage?: boolean;
    /** Where the card is, passed on to the item's page (its library's collection type, or Home). */
    context?: string;
    /** It's being recorded now. Worked out from the item when left out. */
    isRecording?: boolean;
    /** The time that live programmes' progress is shown for. Defaults to now. */
    now?: number;
    /** On its own show's page: name episodes by number and title, without the show. */
    isInShow?: boolean;
}

/** Sharp on high-density screens without fetching images far bigger than the card. */
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);

/**
 * A `MediaCard` for a server item: its artwork, title, progress, link to its page and its action menu. On desktop,
 * resting the mouse on something to watch grows it into a preview with quick actions.
 */
/** What a card shows with no artwork: a film unless it's TV, music or a person. */
function getFallbackIcon(item: BaseItemDto) {
    switch (item.Type) {
        case 'Program':
        case 'TvChannel':
            return <LiveTvRounded />;
        case 'MusicAlbum':
        case 'Audio':
        case 'Playlist':
            return <MusicNoteRounded />;
        case 'MusicArtist':
        case 'Person':
            return <PersonRounded />;
        default:
            return undefined;
    }
}

const ItemCard: FC<ItemCardProps> = ({
    item: listItem, shape, onChanged, preferEpisodeImage, context = 'home', isRecording, now, isInShow = false
}) => {
    const { api, user } = useApi();
    const layout = useLayoutMode();
    const width = CARD_WIDTH[layout][shape];

    // A change made in the preview shows at once, until the list has been refetched
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const item = useMemo(() => (
        changed?.item === listItem ? { ...listItem, UserData: changed.userData } : listItem
    ), [ changed, listItem ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto) => {
        setChanged({ item: listItem, userData });
    }, [ listItem ]);

    const image = useMemo(() => getCardImage(api, item, shape, width * pixelRatio(), {
        preferEpisodeImage: preferEpisodeImage ?? userSettings.useEpisodeImagesInNextUpAndResume()
    }), [ api, item, preferEpisodeImage, shape, width ]);
    const { title, subtitle } = isInShow && item.Type === 'Episode' ? getSeasonEpisodeText(item) : getCardText(item);
    const { progress: watched, played } = getPlayState(item);
    const aired = getAiredPercent(item, now);
    const progress = aired ?? watched;
    const progressLabel = aired === undefined ? undefined : globalize.translate('LanternPercentAired', Math.round(aired));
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

    const renderPreview = useCallback((close: () => void) => (
        <ItemPreview
            item={item}
            href={href}
            progress={progress}
            progressLabel={progressLabel}
            onUserDataChange={onUserDataChange}
            onChanged={onChanged}
            onMenuClick={onMenuClick}
            close={close}
        />
    ), [ href, item, onChanged, onMenuClick, onUserDataChange, progress, progressLabel ]);

    const card = (
        <MediaCard
            title={title}
            subtitle={subtitle}
            shape={shape}
            imageUrl={image?.url}
            blurhash={blurhash}
            progress={progress}
            progressLabel={progressLabel}
            played={played}
            isRecording={isRecording ?? isRecordingNow(item, now)}
            href={href}
            onMenuClick={onMenuClick}
            fallbackIcon={getFallbackIcon(item)}
        />
    );

    if (layout !== 'desktop' || !hasPreview(item)) return card;
    return <HoverPreview label={title} renderPreview={renderPreview}>{card}</HoverPreview>;
};

export default ItemCard;
