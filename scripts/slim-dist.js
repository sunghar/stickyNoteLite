'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appDir = path.join(root, 'outputs', 'stickyNote-win32-x64');
const localeDir = path.join(appDir, 'locales');
const keepLocales = new Set(['en-US.pak', 'zh-CN.pak', 'zh-TW.pak']);
const zipPath = path.join(root, 'outputs', 'stickyNote-win32-x64.zip');

function bytesOf(target) {
	let total = 0;
	for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
		const full = path.join(target, entry.name);
		if (entry.isDirectory()) {
			total += bytesOf(full);
		} else {
			total += fs.statSync(full).size;
		}
	}
	return total;
}

if (!fs.existsSync(appDir)) {
	console.error('Packaged app not found: ' + appDir);
	process.exit(1);
}

const before = bytesOf(appDir);
let removed = 0;
if (fs.existsSync(localeDir)) {
	for (const name of fs.readdirSync(localeDir)) {
		if (!keepLocales.has(name)) {
			fs.rmSync(path.join(localeDir, name), { force: true });
			removed += 1;
		}
	}
}

const after = bytesOf(appDir);
if (fs.existsSync(zipPath)) {
	fs.rmSync(zipPath, { force: true });
}
execFileSync(
	'powershell.exe',
	[
		'-NoProfile',
		'-Command',
		`Compress-Archive -Path '${appDir}' -DestinationPath '${zipPath}' -CompressionLevel Optimal -Force`
	],
	{ stdio: 'inherit' }
);
const zipSize = fs.statSync(zipPath).size;

function mb(size) {
	return (size / 1024 / 1024).toFixed(1);
}

console.log(
	`Slimmed ${removed} locale files: ${mb(before)} MB -> ${mb(after)} MB; archive ${mb(zipSize)} MB`
);
