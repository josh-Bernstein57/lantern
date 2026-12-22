// Stand-ins for what the plugin talks to: Seerr, and AI servers with an OpenAI-style API. What they "write" repeats
// what they were given, so tests can tell what the plugin sent.
import { createServer } from 'node:http';

export const HELPERS_PORT = Number(process.env.E2E_HELPERS_PORT ?? 8198);
export const SEERR_KEY = 'made-up-key-for-tests';

const CONCEPTS = [ /light|keeper|harbour|coast/i, /space|signal|planet|stars/i, /boat|paper|children|river/i ];
const embed = text => [ ...CONCEPTS.map(concept => (concept.test(text) ? 1 : 0)), 0.2 ];

const EMPTY_TITLE = { overview: 'Made up for tests.', posterPath: null };
const TITLES = [
    { id: 11, mediaType: 'movie', title: 'The Far Shore', releaseDate: '2024-05-01', ...EMPTY_TITLE },
    { id: 12, mediaType: 'tv', name: 'Shoreline', firstAirDate: '2022-01-01', ...EMPTY_TITLE },
    { id: 13, mediaType: 'person', name: 'Shore Person' }
];
const STATUS = { pending: 2 };

/** @param {{ userIds: string[] }} options People with an account in Seerr. */
export const startHelpers = async ({ userIds }) => {
    const state = { requests: [], calls: [], generated: 0 };
    const withInfo = title => {
        const requests = state.requests.filter(request => request.mediaId === title.id);
        return requests.length ? { ...title, mediaInfo: { tmdbId: title.id, status: STATUS.pending, requests: requests.map(({ seasons = [] }) => ({ status: 1, seasons: seasons.map(seasonNumber => ({ seasonNumber })) })) } } : title;
    };

    const seerr = (method, path, params, body, headers) => {
        if (headers['x-api-key'] !== SEERR_KEY) return [ 403, { message: 'Wrong key' } ];
        if (path === 'user') return [ 200, { results: Number(params.get('skip')) ? [] : userIds.map((id, i) => ({ id: i + 5, jellyfinUserId: id.replaceAll('-', '') })) } ];
        const user = headers['x-api-user'];
        if (path === 'search') return [ 200, { results: TITLES.filter(title => (title.title ?? title.name).toLowerCase().includes(params.get('query').toLowerCase())).map(withInfo) } ];
        if (path === 'request' && method === 'POST') {
            if (state.requests.some(request => request.mediaId === body.mediaId && request.mediaType === 'movie')) return [ 409, { message: 'Request for this media already exists.' } ];
            state.requests.push({ ...body, user });
            return [ 201, { status: 1 } ];
        }
        if (path === 'request') {
            const own = state.requests.filter(request => request.user === user && request.user === params.get('requestedBy'));
            return [ 200, { results: own.reverse().map(({ mediaId, mediaType }) => ({ status: 1, type: mediaType, media: { tmdbId: mediaId, status: STATUS.pending } })) } ];
        }
        const title = withInfo(TITLES.find(({ id }) => path.endsWith(`/${id}`)));
        return [ 200, { ...title, seasons: [ 0, 1, 2 ].map(n => ({ seasonNumber: n, name: n ? `Season ${n}` : 'Specials', episodeCount: 6 })) } ];
    };

    const ai = (path, body) => {
        if (path === 'embeddings') return { data: body.input.map((text, index) => ({ index, embedding: embed(text) })) };
        if (path === 'chat/completions') {
            state.generated++;
            const [ instructions, text ] = body.messages.map(message => message.content);
            const lines = text.trim().split('\n');
            const content = instructions.startsWith('You get a stretch') ? `Part from "${lines[0]}" to "${lines[lines.length - 1]}".` : `<think>Hm.</think>Recap of: ${text}`;
            return { choices: [ { message: { content } } ] };
        }
        return { language: 'english', segments: [ { start: 1, end: 3, text: ' The tide is coming in.' }, { start: 4, end: 6.5, text: 'Then we leave.' }, { start: 7, end: 9, text: ' [Music]' } ] };
    };

    const server = createServer(async (request, response) => {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const raw = Buffer.concat(chunks);
        const url = new URL(request.url, 'https://helpers');
        const body = request.headers['content-type']?.includes('json') ? JSON.parse(raw.toString()) : undefined;
        state.calls.push(url.pathname);
        const [ status, answer ] = url.pathname.startsWith('/api/v1/') ?
            seerr(request.method, url.pathname.slice('/api/v1/'.length), url.searchParams, body, request.headers) :
            [ 200, ai(url.pathname.slice('/v1/'.length), body) ];
        response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
    });
    await new Promise(done => server.listen(HELPERS_PORT, done));
    return { state, close: () => new Promise(done => server.close(done)) };
};
