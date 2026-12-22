import React, { type FC, useCallback } from 'react';

import { MediaCard } from 'components/ui';
import globalize from 'lib/globalize';

import type { RequestTitle, TitleState } from './api';

export const STATE_KEYS: Record<TitleState, string> = {
    None: 'LanternRequestNone',
    Pending: 'LanternRequestPending',
    Processing: 'LanternRequestProcessing',
    Partial: 'LanternRequestPartial',
    Available: 'LanternRequestAvailable',
    Declined: 'LanternRequestDeclined'
};

interface RequestCardProps {
    title: RequestTitle;
    onOpen: (title: RequestTitle) => void;
}

/** A title from Seerr: its page when it's in the library, else its request. */
const RequestCard: FC<RequestCardProps> = ({ title, onOpen }) => {
    const onClick = useCallback(() => onOpen(title), [ onOpen, title ]);
    const isHere = title.State === 'Available' && title.ItemId;
    return (
        <MediaCard
            title={title.Name}
            subtitle={[ title.Year, title.State === 'None' ? '' : globalize.translate(STATE_KEYS[title.State]) ].filter(Boolean).join(' · ')}
            imageUrl={title.PosterPath ? `https://image.tmdb.org/t/p/w342${title.PosterPath}` : undefined}
            shape='portrait'
            href={isHere ? `#/details?id=${title.ItemId}` : undefined}
            onClick={isHere ? undefined : onClick}
        />
    );
};

export default RequestCard;
