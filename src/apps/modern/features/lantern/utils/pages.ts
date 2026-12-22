import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/** How many items to fetch at a time as a list is scrolled: several screens' worth on a large display. */
export const PAGE_SIZE = 100;

interface ItemsPage<T> {
    Items?: T[] | null;
    TotalRecordCount?: number;
}

/** Where the next page starts, or undefined when everything has been fetched. */
export function getNextStart<T>(last: ItemsPage<T>, pages: ItemsPage<T>[]) {
    const loaded = pages.reduce((count, page) => count + (page.Items?.length ?? 0), 0);
    // An empty page ends the list even if the count says otherwise (items deleted meanwhile)
    return last.Items?.length && loaded < (last.TotalRecordCount ?? 0) ? loaded : undefined;
}

/** All the items fetched so far, each once: one added on the server meanwhile shifts the pages by one. */
export function joinPages<T extends { Id?: string | null } = BaseItemDto>(pages: ItemsPage<T>[] = []) {
    const seen = new Set<string>();
    return pages.flatMap(page => page.Items ?? []).filter(item => {
        const key = item.Id;
        if (!key) return true;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
