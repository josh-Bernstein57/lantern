import { ConnectionState, ServerConnections } from 'lib/jellyfin-apiclient';
import appSettings from 'scripts/settings/appSettings';
import Dashboard from 'utils/dashboard';

/** A server this app knows, as the connection manager keeps it. */
export interface KnownServer {
    Id: string;
    Name?: string;
    ManualAddress?: string;
    LocalAddress?: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the connection manager is untyped JavaScript */

/** Goes on from a connection attempt, as the existing pages do. Returns the message key when it can't. */
function followConnection(result: any): string | undefined {
    switch (result?.State) {
        case ConnectionState.SignedIn:
            Dashboard.onServerChanged(result.ApiClient.getCurrentUserId(), result.ApiClient.accessToken(), result.ApiClient);
            void Dashboard.navigate('home');
            return undefined;
        case ConnectionState.ServerSignIn:
            if (result.SystemInfo && !result.SystemInfo.StartupWizardCompleted) {
                void Dashboard.navigate('/wizard/start');
                return undefined;
            }
            Dashboard.onServerChanged(null, null, result.ApiClient);
            void Dashboard.navigate(`login?serverid=${result.Servers[0].Id}`);
            return undefined;
        case ConnectionState.ServerSelection:
            void Dashboard.navigate('selectserver');
            return undefined;
        case ConnectionState.ServerUpdateNeeded:
            return 'ServerUpdateNeeded';
        default:
            return 'MessageUnableToConnectToServer';
    }
}

const connect = async (attempt: Promise<any>) => {
    try {
        return followConnection(await attempt);
    } catch (err) {
        console.error('[Lantern sign-in] could not connect', err);
        return 'MessageUnableToConnectToServer';
    }
};

const getOptions = () => ({ enableAutoLogin: appSettings.enableAutoLogin() });

/** Connects to an address typed in, with or without http:// and a trailing slash. */
export function connectToAddress(address: string) {
    let host = address.trim();
    while (host.endsWith('/')) host = host.slice(0, -1);
    return connect((ServerConnections as any).connectToAddress(host, getOptions()));
}

export function connectToServer(server: KnownServer) {
    return connect((ServerConnections as any).connectToServer(server, getOptions()));
}

export const getServers = () => (ServerConnections as any).getAvailableServers() as Promise<KnownServer[]>;

export const forgetServer = (server: KnownServer) => (ServerConnections as any).deleteServer(server.Id) as Promise<void>;
/* eslint-enable @typescript-eslint/no-explicit-any */
