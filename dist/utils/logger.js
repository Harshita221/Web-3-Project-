const levelOrder = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40
};
function getEnvLevel() {
    const raw = (process.env.LOG_LEVEL || "info").toLowerCase();
    if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error")
        return raw;
    return "info";
}
const currentLevel = getEnvLevel();
function shouldLog(level) {
    return levelOrder[level] >= levelOrder[currentLevel];
}
function ts() {
    return new Date().toISOString();
}
export const logger = {
    debug: (...args) => {
        if (shouldLog("debug"))
            console.debug(ts(), "DEBUG", ...args);
    },
    info: (...args) => {
        if (shouldLog("info"))
            console.info(ts(), "INFO ", ...args);
    },
    warn: (...args) => {
        if (shouldLog("warn"))
            console.warn(ts(), "WARN ", ...args);
    },
    error: (...args) => {
        if (shouldLog("error"))
            console.error(ts(), "ERROR", ...args);
    }
};
