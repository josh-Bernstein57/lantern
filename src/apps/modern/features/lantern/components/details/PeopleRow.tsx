import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import PersonRounded from '@mui/icons-material/PersonRounded';
import React, { type FC } from 'react';

import { appRouter } from 'components/router/appRouter';
import { CARD_WIDTH, MediaCard, MediaRow, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import * as userSettings from 'scripts/settings/userSettings';

import { PAGE_GUTTER } from '../Billboard';

interface PeopleRowProps {
    title: string;
    people: BaseItemPerson[];
    item: BaseItemDto;
}

/** Cast or guest stars: round photos with the part each played, each linking to the person's page. */
const PeopleRow: FC<PeopleRowProps> = ({ title, people, item }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    if (!people.length) return null;
    const width = CARD_WIDTH[layout].circle * Math.min(window.devicePixelRatio || 1, 2);

    return (
        <MediaRow title={title} shape='circle' gutter={layout === 'tv' ? undefined : PAGE_GUTTER[layout]}>
            {people.map(person => {
                const tag = person.PrimaryImageTag;
                const imageUrl = api && person.Id && tag ?
                    getImageApi(api).getItemImageUrlById(person.Id, ImageType.Primary, { tag, maxWidth: Math.round(width), quality: 90 }) :
                    undefined;
                const blurhash = tag && userSettings.enableBlurhash() ? person.ImageBlurHashes?.Primary?.[tag] ?? undefined : undefined;
                return (
                    <MediaCard
                        // The same person can be credited twice (two parts)
                        key={`${person.Id ?? person.Name}-${person.Type}-${person.Role}`}
                        title={person.Name ?? ''}
                        subtitle={person.Role ?? undefined}
                        shape='circle'
                        imageUrl={imageUrl}
                        blurhash={blurhash}
                        href={appRouter.getRouteUrl({ Id: person.Id, Name: person.Name, Type: 'Person', ServerId: item.ServerId })}
                        fallbackIcon={<PersonRounded />}
                    />
                );
            })}
        </MediaRow>
    );
};

export default PeopleRow;
