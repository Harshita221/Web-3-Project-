export type LogLevel = "debug" | "info" | "warn" | "error";

const levelOrder: Record<LogLevel, number> = {
	debug: 10,
	info: 20,
	warn: 30,
	error: 40
};

function getEnvLevel(): LogLevel {
	const raw = (process.env.LOG_LEVEL || "info").toLowerCase();
	if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") return raw;
	return "info";
}

const currentLevel = getEnvLevel();

function shouldLog(level: LogLevel): boolean {
	return levelOrder[level] >= levelOrder[currentLevel];
}

function ts(): string {
	return new Date().toISOString();
}

export const logger = {
	debug: (...args: unknown[]) => {
		if (shouldLog("debug")) console.debug(ts(), "DEBUG", ...args);
	},
	info: (...args: unknown[]) => {
		if (shouldLog("info")) console.info(ts(), "INFO ", ...args);
	},
	warn: (...args: unknown[]) => {
		if (shouldLog("warn")) console.warn(ts(), "WARN ", ...args);
	},
	error: (...args: unknown[]) => {
		if (shouldLog("error")) console.error(ts(), "ERROR", ...args);
	}
};
