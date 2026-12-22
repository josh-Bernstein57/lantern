import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, type PropsWithChildren, useCallback, useState } from 'react';

import Loading from 'components/loading/LoadingComponent';
import { useLayoutMode } from 'components/ui';
import { getDisplayPreferencesQuery } from 'hooks/api/useDisplayPreferences';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { isUnlocked, PIN_KEY, setUnlocked } from './pin';
import PinEntry, { tryStored } from './PinEntry';
import { switchProfile } from './profiles';
import SessionCard, { focusSx } from './SessionCard';

/**
 * Asks for the signed-in profile's PIN when the app starts, if it has one, before showing anything of theirs.
 * Someone else can go to "Who's watching?" from there.
 */
// eslint-disable-next-line sonarjs/function-return-type -- all of them React nodes
const ProfileGate: FC<PropsWithChildren> = ({ children }) => {
    const { api, user } = useApi();
    const isTv = useLayoutMode() === 'tv';
    const userId = user?.Id;
    const [ openedId, setOpenedId ] = useState<string>();
    const isOpen = !userId || openedId === userId || isUnlocked(userId);

    // Always asked anew: a saved answer may be from before the PIN was set
    const { data, isFetchedAfterMount, isError } = useQuery({
        ...getDisplayPreferencesQuery(api, { displayPreferencesId: 'usersettings', client: 'emby', userId }),
        staleTime: 0,
        refetchOnMount: 'always',
        enabled: !!api && !isOpen
    });
    const pin = data?.CustomPrefs?.[PIN_KEY];

    const onRight = useCallback(() => {
        setUnlocked(userId);
        setOpenedId(userId);
    }, [ userId ]);
    const onSwitch = useCallback(() => {
        void switchProfile(user!.ServerId!);
    }, [ user ]);

    if (!isOpen && !isFetchedAfterMount && !isError) return <Loading />;
    if (isOpen || !pin) return children;
    return (
        <SessionCard id='lanternPinPage' title={globalize.translate('LanternPin')} heading={globalize.translate('LanternPinFor', user.Name ?? '')}>
            <PinEntry userId={userId} onTry={tryStored(userId, pin, onRight)} />
            <Box sx={{ textAlign: 'center', mt: 3 }}>
                <Button color='inherit' onClick={onSwitch} sx={focusSx(isTv)}>{globalize.translate('LanternSwitchProfile')}</Button>
            </Box>
        </SessionCard>
    );
};

export default ProfileGate;
