import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import appSettings from 'scripts/settings/appSettings';
import Dashboard from 'utils/dashboard';

import { setUnlocked } from './pin';
import { saveProfile } from './profiles';

/** Why signing in failed, as the existing page tells them apart. */
export type SignInError = 'invalid' | 'unauthorized' | 'unreachable';

/** The message key for a failed sign-in. */
export const SIGN_IN_ERROR_KEYS: Record<SignInError, string> = {
    invalid: 'MessageInvalidUser',
    unauthorized: 'MessageUnauthorizedUser',
    unreachable: 'MessageUnableToConnectToServer'
};

export function getSignInError(error: unknown): SignInError {
    const status = (error as { response?: { status?: number } } | undefined)?.response?.status;
    if (status === 401) return 'invalid';
    if (status === 403) return 'unauthorized';
    return 'unreachable';
}

/** Where to go once signed in: the page that sent here (`url`), else Home. */
export function getTargetUrl(url: string | null) {
    if (url) {
        try {
            return decodeURIComponent(url);
        } catch (err) {
            console.warn('[Lantern sign-in] unable to decode url param', url, err);
        }
    }
    return '/home';
}

/**
 * Hands the session to the app, as the existing page does, and goes on. `isTrusted` when a password, a PIN or a code
 * was given for it: otherwise a profile with a PIN still asks for it.
 */
export async function finishSignIn(result: AuthenticationResult, url: string, isTrusted: boolean) {
    const serverId = result.ServerId;
    if (!serverId) throw new Error('serverId is required');
    const apiClient = ServerConnections.getOrCreateApiClient(serverId);
    // The legacy ApiClient's own sign-in bookkeeping (untyped JavaScript)
    const legacyClient = apiClient as unknown as { onAuthenticated: (client: unknown, auth: AuthenticationResult) => Promise<void> };
    await legacyClient.onAuthenticated(apiClient, result);
    ServerConnections.setLocalApiClient(apiClient);
    setUnlocked(isTrusted ? result.User?.Id : undefined);
    if (appSettings.enableAutoLogin() !== false) saveProfile(result);
    void Dashboard.navigate(url || 'home');
}

function getApi(serverId: string | undefined) {
    const api = ServerConnections.getApi(serverId);
    if (!api) throw new Error('No server to sign in to');
    return api;
}

export async function signInByName(serverId: string | undefined, username: string, password: string) {
    const { data } = await getAuthenticationApi(getApi(serverId)).authenticateUserByName({
        authenticateUserByName: { Username: username, Pw: password }
    });
    return data;
}

export interface QuickConnectCallbacks {
    onCode: (code: string) => void;
    onSignedIn: (result: AuthenticationResult) => void;
    /** The message key to show: Quick Connect is off, or was turned off before the code was entered. */
    onFail: (messageKey: string) => void;
}

/** The existing page's wait between checks for an entered code. */
export const QUICK_CONNECT_INTERVAL = 5000;

/**
 * Asks the server for a Quick Connect code and checks every 5 s whether it was entered on a signed-in device.
 * Returns a function that stops checking.
 */
export function startQuickConnect(serverId: string | undefined, { onCode, onSignedIn, onFail }: QuickConnectCallbacks) {
    const authenticationApi = getAuthenticationApi(getApi(serverId));
    let interval: ReturnType<typeof setInterval> | undefined;
    let isStopped = false;
    const stop = () => {
        isStopped = true;
        clearInterval(interval);
    };

    const check = async (secret: string) => {
        try {
            const { data: state } = await authenticationApi.getQuickConnectState({ secret });
            if (!state.Authenticated || isStopped) return;
            stop();
            const { data: result } = await authenticationApi.authenticateWithQuickConnect({ quickConnectDto: { Secret: secret } });
            onSignedIn(result);
        } catch (err) {
            stop();
            console.error('[Lantern sign-in] Quick Connect failed', err);
            onFail('QuickConnectDeactivated');
        }
    };

    authenticationApi.initiateQuickConnect().then(({ data }) => {
        if (isStopped) return;
        if (!data.Secret || !data.Code) {
            console.error('[Lantern sign-in] malformed Quick Connect response', data);
            onFail('QuickConnectNotActive');
            return;
        }
        const secret = data.Secret;
        onCode(data.Code);
        interval = setInterval(() => {
            void check(secret);
        }, QUICK_CONNECT_INTERVAL);
    }).catch((err: unknown) => {
        console.error('[Lantern sign-in] Quick Connect error', err);
        if (!isStopped) onFail('QuickConnectNotActive');
    });

    return stop;
}
