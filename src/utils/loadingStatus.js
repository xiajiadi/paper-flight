export function reportLoading(message = '') {
    window.dispatchEvent(new CustomEvent('portfolio-loading', { detail: message }));
}
export function reportFailure(message) {
    window.dispatchEvent(new CustomEvent('portfolio-failure', { detail: message }));
}
