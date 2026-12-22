import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC } from 'react';

import { type CardShape, MediaRow, useLayoutMode } from 'components/ui';

import { PAGE_GUTTER } from './Billboard';
import ItemCard, { type CardList } from './ItemCard';

interface ItemRowProps {
    title: string;
    items?: BaseItemDto[] | null;
    shape: CardShape;
    seeAllHref?: string;
    /** Everything in the row is being recorded now. */
    isRecording?: boolean;
    /** For live rows: when the items were fetched, the time their progress bars show. */
    updatedAt?: number;
    /** Show episodes' own stills rather than their series artwork. Defaults to the user's display setting. */
    preferEpisodeImage?: boolean;
    /** Passed on to the items' pages. */
    context?: string;
    /** On a show's own page: name episodes without the show. */
    isInShow?: boolean;
    /** Which list it is, for the ways to take a title out of it. */
    row?: CardList;
    onChanged: () => void;
}

/** A titled row of server items. Rows with nothing in them aren't shown. */
const ItemRow: FC<ItemRowProps> = ({
    title, items, shape, seeAllHref, isRecording, updatedAt, preferEpisodeImage, context, isInShow, row, onChanged
}) => {
    const layout = useLayoutMode();
    if (!items?.length) return null;

    return (
        <MediaRow
            title={title}
            shape={shape}
            seeAllHref={layout === 'tv' ? undefined : seeAllHref}
            gutter={layout === 'tv' ? undefined : PAGE_GUTTER[layout]}
        >
            {items.map(item => (
                <ItemCard
                    key={item.Id}
                    item={item}
                    shape={shape}
                    isRecording={isRecording}
                    now={updatedAt}
                    preferEpisodeImage={preferEpisodeImage}
                    context={context}
                    isInShow={isInShow}
                    row={row}
                    onChanged={onChanged}
                />
            ))}
        </MediaRow>
    );
};

export default ItemRow;
