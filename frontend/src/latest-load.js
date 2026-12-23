/**
 * Wrap a view's load so that its promise settles when the view has painted
 * what was asked for last. A load that a newer one overtook returns early
 * with nothing painted; whoever awaits it (Back, before it restores the
 * scroll position) must wait for the newer one instead (CHT-2209).
 * @param {(...args: any[]) => Promise<any>} load
 */
export function followLatest(load) {
    let latest = null;
    return (...args) => {
        const mine = load(...args).then(value => (mine === latest ? value : latest));
        latest = mine;
        return mine;
    };
}
