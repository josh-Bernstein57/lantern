import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import React, { type FC, useMemo } from 'react';

import globalize from 'lib/globalize';

import { usePersonItems, useRefreshDetails, useSimilarItems } from '../../hooks/useDetailsQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { getCredits } from '../../utils/details';
import ItemRow from '../ItemRow';
import CoverHero from './CoverHero';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';

/** Lantern's page for a book or audiobook: its cover, Read or Play, what it's about, and more by its author. */
const BookDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const author = getCredits(item).authors[0];
    const kind = item.Type === 'AudioBook' ? BaseItemKind.AudioBook : BaseItemKind.Book;
    const { data: byAuthor } = usePersonItems(author?.Id, kind);
    const others = useMemo(() => byAuthor?.filter(book => book.Id !== item.Id), [ byAuthor, item.Id ]);
    const { data: similar } = useSimilarItems(item);

    return (
        <DetailsPage title={item.Name}>
            <CoverHero item={item}>
                <DetailsActions
                    item={item}
                    playLabel={kind === BaseItemKind.Book ? 'LanternRead' : undefined}
                    onUserDataChange={onUserDataChange}
                    onChanged={refresh}
                />
            </CoverHero>
            <DetailsInfo item={item} />
            <ItemRow title={globalize.translate('MoreFromValue', author?.Name ?? '')} items={others} shape='portrait' context='books' onChanged={refresh} />
            <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='portrait' context='books' onChanged={refresh} />
        </DetailsPage>
    );
};

export default BookDetails;
