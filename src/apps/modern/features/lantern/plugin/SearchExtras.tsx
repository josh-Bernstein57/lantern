import React, { type FC, useCallback, useState } from 'react';

import { MediaRow, useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import ItemCard from '../components/ItemCard';
import type { RequestTitle } from './api';
import RequestCard from './RequestCard';
import RequestSheet from './RequestSheet';
import { useDescriptionSearch, usePlugin, useTitleSearch } from './usePlugin';

const noop = () => { /* search results aren't changed from their cards */ };

/** What the plugin finds besides names: what fits a description, and what could be requested. */
export function useSearchExtras(query: string, isWholeServer: boolean) {
    const plugin = usePlugin();
    const described = useDescriptionSearch(query, isWholeServer && plugin.Search === true);
    const titles = useTitleSearch(query, isWholeServer && plugin.Requests === true);
    const requestable = titles.data?.filter(title => title.State !== 'Available') ?? [];
    return {
        described: described.data ?? [],
        requestable,
        /** Something was found, or may still be. */
        hasAny: described.isLoading || titles.isLoading || Boolean(described.data?.length) || requestable.length > 0
    };
}

const SearchExtras: FC<{ extras: ReturnType<typeof useSearchExtras>; gutter: string | number }> = ({ extras, gutter }) => {
    const isTv = useLayoutMode() === 'tv';
    const [ picked, setPicked ] = useState<RequestTitle>();
    const onClose = useCallback(() => setPicked(undefined), []);
    const rowGutter = isTv ? undefined : gutter;

    return (
        <>
            {extras.described.length > 0 && (
                <MediaRow title={globalize.translate('LanternByDescription')} shape='portrait' gutter={rowGutter}>
                    {extras.described.map(item => <ItemCard key={item.Id} item={item} shape='portrait' onChanged={noop} />)}
                </MediaRow>
            )}
            {extras.requestable.length > 0 && (
                <MediaRow title={globalize.translate('LanternNotHere')} shape='portrait' gutter={rowGutter} seeAllHref='#/requests'>
                    {extras.requestable.map(title => <RequestCard key={`${title.Type}${title.Id}`} title={title} onOpen={setPicked} />)}
                </MediaRow>
            )}
            {picked && <RequestSheet title={picked} onClose={onClose} />}
        </>
    );
};

export default SearchExtras;
