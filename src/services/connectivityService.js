const listeners = new Set();
let state = {blocked: false, checking: false};
let generation = 0;
let pendingProbe = null;

export function getConnectionState() { return state; }
export function subscribeConnection(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
function update(next) {
    state = {...state, ...next};
    listeners.forEach(listener => listener(state));
}
export function reportConnectionFailure() {
    generation++;
    update({blocked: true});
}

// Only transport failures and server unavailability affect the global gate.
// Authentication and validation responses remain the responsibility of each flow.
export async function fetchWithConnectivity(url, options) {
    try {
        const response = await fetch(url, options);
        if (response.status >= 500) reportConnectionFailure();
        return response;
    } catch (error) {
        reportConnectionFailure();
        throw error;
    }
}

export function checkConnection() {
    if (pendingProbe?.generation === generation) return pendingProbe.promise;
    const currentGeneration = generation;
    const probe = {generation: currentGeneration};
    pendingProbe = probe;
    update({checking: true});
    probe.promise = (async () => {
        const controller = new AbortController();
        let timer;
        try {
            const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
            if (!base || !/^https?:\/\//i.test(base)) return;
            const timeout = new Promise((_, reject) => {
                timer = setTimeout(() => { controller.abort(); reject(new Error('CONNECTION_TIMEOUT')); }, 10000);
            });
            // A public, read-only endpoint: never replay a failed write to check connectivity.
            const response = await Promise.race([
                fetch(base + '/colors', {headers: {Accept: 'application/json'}, signal: controller.signal}), timeout,
            ]);
            if (currentGeneration === generation) update({blocked: response.status >= 500});
        } catch {
            if (currentGeneration === generation) update({blocked: true});
        } finally {
            clearTimeout(timer);
            if (pendingProbe === probe) {
                pendingProbe = null;
                update({checking: false});
            }
        }
    })();
    return probe.promise;
}
