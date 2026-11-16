/** Treat stringly YAML booleans safely (`Boolean('false')` is true, avoid that). */
export function workflowBool(v, defaultVal) {
    if (v === undefined || v === null)
        return defaultVal;
    if (typeof v === 'boolean')
        return v;
    if (typeof v === 'string') {
        const s = v.toLowerCase().trim();
        if (s === 'false' || s === '0' || s === 'no' || s === 'off')
            return false;
        if (s === 'true' || s === '1' || s === 'yes' || s === 'on')
            return true;
    }
    return Boolean(v);
}
//# sourceMappingURL=workflow-bool.js.map