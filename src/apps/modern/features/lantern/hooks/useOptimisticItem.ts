import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import { useCallback, useMemo, useState } from 'react';

/** The item with changes made by the page's buttons shown at once, until it has been refetched. */
export function useOptimisticItem(loaded: BaseItemDto) {
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const item = useMemo(() => (
        changed?.item === loaded ? { ...loaded, UserData: changed.userData } : loaded
    ), [ changed, loaded ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto | undefined) => {
        setChanged(userData ? { item: loaded, userData } : undefined);
    }, [ loaded ]);
    return { item, onUserDataChange };
}
