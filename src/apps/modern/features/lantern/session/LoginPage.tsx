import type { Api } from '@jellyfin/sdk';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import PersonRounded from '@mui/icons-material/PersonRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import createDOMPurify from 'dompurify';
import markdownIt from 'markdown-it';
import React, { type FC, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { getBrandingOptionsQuery } from 'apps/dashboard/features/branding/api/useBrandingOptions';
import { appHost } from 'components/apphost';
import focusManager from 'components/focusManager';
import { useLayoutMode } from 'components/ui';
import { AppFeature } from 'constants/appFeature';
import { SPLASHSCREEN_URL } from 'constants/branding';
import { getPublicUsersQuery } from 'hooks/api/usePublicUsers';
import { getQuickConnectEnabledQuery } from 'hooks/useQuickConnect';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import appSettings from 'scripts/settings/appSettings';
import Dashboard from 'utils/dashboard';

import { getStatus, openHouseholdProfile } from '../plugin/api';
import PinEntry, { tryStored } from './PinEntry';
import { findHousehold, type Household, forgetProfile, getSavedProfiles, mergeProfiles, openProfile, type SavedProfile } from './profiles';
import SessionCard, { focusSx } from './SessionCard';
import { finishSignIn, getSignInError, getTargetUrl, SIGN_IN_ERROR_KEYS, signInByName, startQuickConnect } from './signIn';

const domPurify = createDOMPurify();

/** What the card shows: the people to pick from, a PIN or a password for one of them, a name and password, or a Quick Connect code. */
type Mode = 'users' | 'pin' | 'password' | 'manual' | 'quick';

/** A person to sign in as: their picture large and round, their name under it. */
const UserTile: FC<{ user: UserDto; imageUrl?: string; size: number; isTv: boolean; onClick?: () => void; tileRef?: React.Ref<HTMLButtonElement> }> = ({
    user, imageUrl, size, isTv, onClick, tileRef
}) => (
    <ButtonBase
        ref={tileRef}
        onClick={onClick}
        disabled={!onClick}
        sx={{
            flexDirection: 'column',
            borderRadius: '12px',
            p: 1,
            color: 'text.primary',
            transition: 'transform 150ms ease-out',
            '&:hover img, &:hover .avatar': { boxShadow: '0 0 0 3px rgba(255, 255, 255, 0.85)' },
            ...focusSx(isTv),
            '&.Mui-focusVisible': { transform: isTv ? 'scale(1.06)' : undefined }
        }}
    >
        <Box
            className='avatar'
            sx={{
                width: size,
                height: size,
                borderRadius: '50%',
                overflow: 'hidden',
                bgcolor: 'rgba(255, 255, 255, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}
        >
            {imageUrl ?
                <Box component='img' src={imageUrl} alt='' sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> :
                <PersonRounded sx={{ fontSize: size * 0.55, opacity: 0.7 }} />}
        </Box>
        <Typography sx={{ mt: 1.25, fontWeight: 600, fontSize: isTv ? '1.3rem' : '1.05rem', maxWidth: size + 24 }} noWrap>
            {user.Name}
        </Typography>
    </ButtonBase>
);

/** The server's sign-in notice (Dashboard → Branding), as markdown, made safe; links can't be followed on TV. */
const Disclaimer: FC<{ markdown?: string | null; isTv: boolean }> = ({ markdown, isTv }) => {
    const html = useMemo(() => {
        if (!markdown) return '';
        const container = document.createElement('div');
        // eslint-disable-next-line sonarjs/disabled-auto-escaping -- sanitised, as on the existing page
        container.innerHTML = domPurify.sanitize(markdownIt({ html: true }).render(markdown));
        for (const link of container.querySelectorAll('a')) {
            link.rel = 'noopener noreferrer';
            link.target = '_blank';
            if (isTv) link.tabIndex = -1;
        }
        return container.innerHTML;
    }, [ isTv, markdown ]);
    if (!html) return null;
    return (
        <Box
            sx={{ mt: 3, color: 'text.secondary', fontSize: '0.9rem', textAlign: 'center', '& a': { color: 'secondary.main' } }}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
};

/** Focuses an element on TV once it's shown (the remote has nowhere to start otherwise). */
function useTvFocus<T extends HTMLElement>(isTv: boolean) {
    const ref = useRef<T>(null);
    useEffect(() => {
        if (isTv && ref.current) focusManager.focus(ref.current);
    }, [ isTv ]);
    return ref;
}

interface UsersViewProps {
    users: UserDto[];
    tileSize: number;
    imageUrl: (user: UserDto, size: number) => string | undefined;
    isTv: boolean;
    isQuickConnectEnabled: boolean;
    firstTileRef: React.Ref<HTMLButtonElement>;
    onPick: (user: UserDto) => void;
    onQuickConnect: () => void;
    onManual: () => void;
}

const UsersView: FC<UsersViewProps> = ({ users, tileSize, imageUrl, isTv, isQuickConnectEnabled, firstTileRef, onPick, onQuickConnect, onManual }) => (
    <>
        <Box className='focuscontainer-x' sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: isTv ? 3 : 2 }}>
            {users.map((u, index) => (
                <UserTile
                    key={u.Id}
                    user={u}
                    imageUrl={imageUrl(u, tileSize)}
                    size={tileSize}
                    isTv={isTv}
                    onClick={() => onPick(u)}
                    tileRef={index === 0 ? firstTileRef : undefined}
                />
            ))}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.5, mt: 4 }}>
            {isQuickConnectEnabled && (
                <Button variant='contained' size='large' onClick={onQuickConnect} sx={focusSx(isTv)}>
                    {globalize.translate('ButtonUseQuickConnect')}
                </Button>
            )}
            <Button variant='outlined' color='inherit' size='large' onClick={onManual} sx={focusSx(isTv)}>
                {globalize.translate('ButtonManualLogin')}
            </Button>
        </Box>
    </>
);

/** The Quick Connect code, large, while the server waits for it to be entered on a signed-in device. */
const QuickConnectView: FC<{ code?: string; isTv: boolean; onCancel: () => void }> = ({ code, isTv, onCancel }) => {
    const cancelRef = useTvFocus<HTMLButtonElement>(isTv);
    return (
        <Box sx={{ textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary', mb: 2 }}>{globalize.translate('LanternQuickConnectHelp')}</Typography>
            <Typography
                aria-live='polite'
                sx={{ fontSize: isTv ? '4rem' : '3.25rem', fontWeight: 800, letterSpacing: '0.2em', fontVariantNumeric: 'tabular-nums', minHeight: '1.3em' }}
            >
                {code ?? '…'}
            </Typography>
            <Box sx={{ mt: 3 }}>
                <Button ref={cancelRef} size='large' color='inherit' onClick={onCancel} sx={focusSx(isTv)}>{globalize.translate('ButtonCancel')}</Button>
            </Box>
        </Box>
    );
};

interface CredentialsFormProps {
    /** The person picked from the tiles; without one, a name field. */
    user?: UserDto;
    imageUrl?: string;
    name: string;
    password: string;
    isRemembered: boolean;
    isBusy: boolean;
    isTv: boolean;
    onName: (name: string) => void;
    onPassword: (password: string) => void;
    onRemembered: (isRemembered: boolean) => void;
    onSubmit: (event: FormEvent) => void;
    /** Back to the tiles, when there are any. */
    onCancel?: () => void;
}

const CredentialsForm: FC<CredentialsFormProps> = ({
    user, imageUrl, name, password, isRemembered, isBusy, isTv, onName, onPassword, onRemembered, onSubmit, onCancel
}) => {
    const nameRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    // The first field to fill takes focus (the password when the person was picked)
    useEffect(() => {
        (user ? passwordRef : nameRef).current?.focus();
    }, [ user ]);

    return (
        <Box component='form' onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%', maxWidth: 400, mx: 'auto' }}>
            {user ? (
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                    <UserTile user={user} imageUrl={imageUrl} size={96} isTv={isTv} />
                </Box>
            ) : (
                <TextField
                    inputRef={nameRef}
                    label={globalize.translate('LabelUser')}
                    value={name}
                    onChange={event => onName(event.target.value)}
                    autoComplete='username'
                    autoCapitalize='off'
                    required
                />
            )}
            <TextField
                inputRef={passwordRef}
                label={globalize.translate('LabelPassword')}
                type='password'
                value={password}
                onChange={event => onPassword(event.target.value)}
                autoComplete='current-password'
            />
            <FormControlLabel
                control={<Checkbox checked={isRemembered} onChange={event => onRemembered(event.target.checked)} />}
                label={globalize.translate('RememberMe')}
            />
            <Button type='submit' variant='contained' size='large' disabled={isBusy} sx={focusSx(isTv)}>
                {globalize.translate('ButtonSignIn')}
            </Button>
            {onCancel && <Button size='large' color='inherit' onClick={onCancel} sx={focusSx(isTv)}>{globalize.translate('ButtonCancel')}</Button>}
        </Box>
    );
};

/** Signing in by name: the request, whether it's under way and what went wrong. */
function useSignIn(serverId: string | undefined, targetUrl: string, onFailed: () => void) {
    const [ error, setError ] = useState<string>();
    const [ isBusy, setIsBusy ] = useState(false);
    const signIn = async (username: string, password: string) => {
        setIsBusy(true);
        setError(undefined);
        try {
            const result = await signInByName(serverId, username, password);
            await finishSignIn(result, targetUrl, password !== '');
        } catch (err) {
            console.error('[Lantern sign-in] failed', err);
            onFailed();
            setError(globalize.translate(SIGN_IN_ERROR_KEYS[getSignInError(err)]));
        } finally {
            setIsBusy(false);
        }
    };
    return { error, setError, isBusy, signIn };
}

/** Quick Connect while `isActive`: the code to show, checked until it's entered (then signed in) or it stops. */
function useQuickConnectCode(isActive: boolean, serverId: string | undefined, targetUrl: string, onFail: (messageKey: string) => void) {
    const [ code, setCode ] = useState<string>();
    const onFailRef = useRef(onFail);
    onFailRef.current = onFail;
    useEffect(() => {
        if (!isActive) return;
        setCode(undefined);
        return startQuickConnect(serverId, {
            onCode: setCode,
            onSignedIn: result => {
                void finishSignIn(result, targetUrl, true);
            },
            onFail: messageKey => onFailRef.current(messageKey)
        });
    }, [ isActive, serverId, targetUrl ]);
    return code;
}

/** What this server shows before sign-in: its people, whether Quick Connect is on, its branding and splash screen. */
function useServerInfo(api: Api | undefined) {
    const users = useQuery(getPublicUsersQuery(api));
    const isQuickConnectEnabled = useQuery(getQuickConnectEnabledQuery(api)).data === true;
    const branding = useQuery(getBrandingOptionsQuery(api)).data;
    const splashUrl = branding?.SplashscreenEnabled && api ? api.getUri(SPLASHSCREEN_URL) : undefined;
    return { users, isQuickConnectEnabled, branding, splashUrl };
}

function getUserImageUrl(api: Api | undefined, user: UserDto, size: number) {
    if (!api || !user.PrimaryImageTag) return undefined;
    return getImageApi(api).getUserImageUrl(user, { width: Math.round(size * (window.devicePixelRatio || 1)) });
}

/** The people who can open their profile here: those who stayed signed in, and the rest of the household. */
function useProfiles(api: Api | undefined, serverId: string | undefined, listed: UserDto[] | undefined) {
    const saved = useMemo(() => getSavedProfiles(api && serverId), [ api, serverId ]);
    // Not a query: those are written to the browser's storage, where a connection has no place
    const [ household, setHousehold ] = useState<Household | null>(null);
    useEffect(() => {
        if (!serverId || !saved.length) return;
        let isWanted = true;
        void findHousehold(serverId).then(found => {
            if (isWanted) setHousehold(found);
        });
        return () => {
            isWanted = false;
        };
    }, [ saved, serverId ]);
    const people = useMemo(() => mergeProfiles(
        mergeProfiles(listed ?? [], saved),
        (household?.members ?? []).map(({ Id, Name, PrimaryImageTag }) => ({ id: Id, name: Name, imageTag: PrimaryImageTag ?? undefined }))
    ), [ household, listed, saved ]);
    return { saved, household, people };
}

/** No one listed on the server: straight to name and password, as before. */
function getShownMode(mode: Mode, isNobodyListed: boolean): Mode {
    return mode === 'users' && isNobodyListed ? 'manual' : mode;
}

function getHeading(mode: Mode, user?: UserDto) {
    if (mode === 'pin') return globalize.translate('LanternPinFor', user?.Name ?? '');
    if (mode === 'quick') return globalize.translate('QuickConnect');
    return globalize.translate(mode === 'users' ? 'LanternWhoIsWatching' : 'HeaderPleaseSignIn');
}

/**
 * Sign in, in the Lantern look: a card over the server's splash screen with the people on this server as large round
 * tiles (pick one; a password when they have one), sign in by name, Quick Connect with its code shown in the card,
 * forgot password and change server where the app has several servers. Same sign-in as the existing page.
 */
const LoginPage: FC = () => {
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const [ searchParams ] = useSearchParams();
    const serverId = searchParams.get('serverid') ?? undefined;
    const targetUrl = getTargetUrl(searchParams.get('url'));
    const api = ServerConnections.getApi(serverId);

    const { users, isQuickConnectEnabled, branding, splashUrl } = useServerInfo(api);

    const [ mode, setMode ] = useState<Mode>('users');
    const [ user, setUser ] = useState<UserDto>();
    const [ name, setName ] = useState('');
    const [ password, setPassword ] = useState('');
    const [ isRemembered, setIsRemembered ] = useState(() => appSettings.enableAutoLogin() !== false);
    const { error, setError, isBusy, signIn } = useSignIn(serverId, targetUrl, () => setPassword(''));
    const firstTileRef = useRef<HTMLButtonElement>(null);

    const { saved: profiles, household, people } = useProfiles(api, serverId, users.data);
    /** Checks the PIN of the person picked. */
    const [ onTryPin, setOnTryPin ] = useState<(pin: string) => Promise<number | undefined>>();
    const hasUsers = people.length > 0;
    const shownMode = getShownMode(mode, users.isSuccess && !hasUsers);

    useEffect(() => {
        if (isTv && shownMode === 'users' && firstTileRef.current) focusManager.focus(firstTileRef.current);
    }, [ isTv, shownMode, users.data ]);

    const quickCode = useQuickConnectCode(shownMode === 'quick', serverId, targetUrl, messageKey => {
        setError(globalize.translate(messageKey));
        setMode('users');
    });

    const goTo = (next: Mode) => {
        setError(undefined);
        setPassword('');
        setMode(next);
    };

    /** Opens a profile that stayed signed in here. False when its session has ended: then it's the password again. */
    const openSaved = async (profile: SavedProfile) => {
        try {
            const next = await openProfile(serverId!, profile);
            const onRight = () => finishSignIn(next.result, targetUrl, true);
            if (next.pin) {
                const onTry = tryStored(profile.id, next.pin, () => {
                    void onRight();
                });
                setOnTryPin(() => onTry);
                goTo('pin');
            } else {
                await onRight();
            }
            return true;
        } catch (err) {
            console.warn('[Lantern sign-in] a saved profile needs its password again', err);
            if (getSignInError(err) === 'invalid') forgetProfile(serverId!, profile.id);
            return false;
        }
    };

    /** Opens the profile of someone in the household, who hasn't signed in here; the server checks the PIN. */
    const openMember = async (id: string) => {
        const member = household?.members.find(({ Id }) => Id === id);
        if (!household || !member || member.NeedsPassword) return false;
        const onTry = async (pin?: string) => {
            try {
                await finishSignIn(await openHouseholdProfile(household.api, id, pin), targetUrl, true);
            } catch (err) {
                if (getStatus(err) === 401) return (err as { response: { data?: { Wait?: number } } }).response.data?.Wait ?? 0;
                console.error('[Lantern sign-in] the profile did not open', err);
                goTo('password');
                setError(globalize.translate(SIGN_IN_ERROR_KEYS[getSignInError(err)]));
            }
        };
        if (member.HasPin) {
            setOnTryPin(() => onTry);
            goTo('pin');
        } else {
            await onTry();
        }
        return true;
    };

    const onPickUser = async (picked: UserDto) => {
        setUser(picked);
        const saved = profiles.find(({ id }) => id === picked.Id);
        if (saved && await openSaved(saved)) return;
        if (await openMember(picked.Id!)) return;
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- what the existing page goes by for public users
        if (picked.HasPassword !== false) goTo('password');
        else void signIn(picked.Name ?? '', '');
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        appSettings.enableAutoLogin(isRemembered);
        void signIn(shownMode === 'password' ? user?.Name ?? '' : name, password);
    };

    const imageUrl = (u: UserDto, size: number) => getUserImageUrl(api, u, size);

    const tileSize = isTv ? 150 : 120;

    let body;
    if (shownMode === 'users') {
        body = (
            <UsersView
                users={people}
                tileSize={tileSize}
                imageUrl={imageUrl}
                isTv={isTv}
                isQuickConnectEnabled={isQuickConnectEnabled}
                firstTileRef={firstTileRef}
                onPick={picked => {
                    void onPickUser(picked);
                }}
                onQuickConnect={() => goTo('quick')}
                onManual={() => {
                    setName('');
                    goTo('manual');
                }}
            />
        );
    } else if (shownMode === 'pin' && user && onTryPin) {
        body = (
            <>
                <PinEntry userId={user.Id!} onTry={onTryPin} />
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                    <Button color='inherit' onClick={() => goTo('password')} sx={focusSx(isTv)}>{globalize.translate('LanternUsePassword')}</Button>
                    <Button color='inherit' onClick={() => goTo('users')} sx={focusSx(isTv)}>{globalize.translate('ButtonCancel')}</Button>
                </Box>
            </>
        );
    } else if (shownMode === 'quick') {
        body = <QuickConnectView code={quickCode} isTv={isTv} onCancel={() => goTo('users')} />;
    } else {
        body = (
            <CredentialsForm
                user={shownMode === 'password' ? user : undefined}
                imageUrl={user && imageUrl(user, 96)}
                name={name}
                password={password}
                isRemembered={isRemembered}
                isBusy={isBusy}
                isTv={isTv}
                onName={setName}
                onPassword={setPassword}
                onRemembered={setIsRemembered}
                onSubmit={onSubmit}
                onCancel={hasUsers ? () => goTo('users') : undefined}
            />
        );
    }

    const heading = getHeading(shownMode, user);

    return (
        <SessionCard
            id='lanternLoginPage'
            title={globalize.translate('ButtonSignIn')}
            heading={heading}
            error={error}
            backdropUrl={splashUrl}
            isWide={shownMode === 'users'}
        >
            {body}

            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 3 }}>
                <Button color='inherit' sx={{ opacity: 0.75, ...focusSx(isTv) }} onClick={() => Dashboard.navigate('forgotpassword')}>
                    {globalize.translate('ButtonForgotPassword')}
                </Button>
                {appHost.supports(AppFeature.MultiServer) && (
                    <Button color='inherit' sx={{ opacity: 0.75, ...focusSx(isTv) }} onClick={() => Dashboard.selectServer()}>
                        {globalize.translate('ButtonChangeServer')}
                    </Button>
                )}
            </Box>

            <Disclaimer markdown={branding?.LoginDisclaimer} isTv={isTv} />
        </SessionCard>
    );
};

export default LoginPage;
