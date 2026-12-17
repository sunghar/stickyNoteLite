// ./app/index.js

'use strict';

const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, dialog, screen } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow;
let trayIcon;
let applyingBounds = false;
let windowSaveTimer = null;

// One window, no spare renderer, and a small V8 heap. Chromium itself still
// keeps a baseline; this only caps the JavaScript heaps.
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=64');
app.commandLine.appendSwitch(
	'disable-features',
	'SpareRendererForSitePerProcess,BackForwardCache,Translate,MediaRouter,OptimizationHints'
);

app.on('window-all-closed', function () {
	if (process.platform != 'darwin') {
		app.quit();
	}
});
app.on('ready', async () => {
	mainWindow = new BrowserWindow({
		icon: path.join(__dirname, 'src/icon.ico'),
		width: 300,
		height: 600,
		show: false,
		frame: false,
		skipTaskbar: true,
		transparent: true,
		movable: true,
		resizable: true,
		minimizable: false,
		maximizable: false,
		fullscreenable: false,
		closable: true,
		webPreferences: {
			preload: path.join(__dirname, './preload.js'),
			nodeIntegration: false,
			contextIsolation: true,
			spellcheck: false,
			backgroundThrottling: true
		}
	});

	placeInitialWindow();
	mainWindow.on('move', scheduleWindowSave);
	mainWindow.on('resize', scheduleWindowSave);
	mainWindow.on('moved', saveWindowInfoSync);
	mainWindow.on('resized', saveWindowInfoSync);
	mainWindow.loadURL('file://' + __dirname + '/index.html');
	mainWindow.show();
	//mainwindow.openDevTools();

	mainWindow.on('closed', async () => {
		mainWindow = null;

	});

	app.on('activate', function () {
		// 在 macOS 上，当点击 Dock 图标并且没有其他打开的浏览器窗口时，通常在应用程序中重新创建一个窗口。  
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});

	// 创建托盘图标  
	const iconPath = path.join(__dirname, 'src/icon.png');
	trayIcon = new Tray(nativeImage.createFromPath(iconPath));

	const contextMenu = Menu.buildFromTemplate([
		{
			label: '显示窗口', type: 'normal',
			click: () => {
				mainWindow.show();
			}
		},
		{
			label: '退出',
			type: 'normal',
			click: () => storeWindowPosition()//app.quit()
		}
	]);

	trayIcon.setContextMenu(contextMenu);

	trayIcon.on('click', () => {
		console.log('[index.js] Tray icon clicked');
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow();
		} else {
			mainWindow.focus();
		}
	});

	trayIcon.on('double-click', () => {
		console.log('[index.js] Tray icon double-clicked');
	});

	trayIcon.on('right-click', (event, bounds) => {
		console.log('[index.js] Tray icon right-clicked');
	});
	setTimeout(() => {
		mainWindow.show();
		mainWindow.focus();
	}, 1000);



	ipcMain.on('close-window', (event) => {
		mainWindow.hide();
	});

	ipcMain.on('save-data', (event, data) => {
		try {
			const next = data && typeof data === 'object' ? data : defaultNoteData();
			next.window = currentWindowInfo();
			fs.writeFileSync(dataFilePath(), JSON.stringify(next));
			event.reply('data-saved', true);
		} catch (err) {
			console.log('[index.js] data save to file error:', err);
			event.reply('data-saved', false);
		}
	});

	ipcMain.on('restore-data', (event, targetPath) => {
		var filePath = dataFilePath();

		if (targetPath != "") {
			filePath = targetPath;
		}
		console.log('[index.js] restore data file path:'+ filePath);
		fs.readFile(filePath, 'utf8', (err, data) => {
			if (err) {
				console.log('[index.js] restore read file error:', err);
				event.reply('restore-data', null);
			} else {
				try {
					const parsedData = JSON.parse(data);
					event.reply('restore-data', parsedData);
				} catch (e) {
					console.log('[index.js] restore file parse JSON failed:', e);
					event.reply('restore-data', null);
				}
			}
		});
	});

	function appDirectory() {
		if (app.isPackaged) {
			return path.dirname(app.getPath('exe'));
		}
		return process.cwd();
	}

	function dataFilePath() {
		return path.join(appDirectory(), 'data.json');
	}

	function defaultNoteData() {
		return {
			updateTime: null,
			datas: {
				doing: [
					"Welcome to Sticky Note",
					"Add a line and press Enter",
					"Hover a line for actions"
				],
				done: []
			},
			filePath: "",
			backgroundColor: "",
			fontColor: "",
			fontSize: 16,
			fontStyle: "normal"
		};
	}

	function readNoteData() {
		try {
			const data = JSON.parse(fs.readFileSync(dataFilePath(), 'utf8'));
			return data && typeof data === 'object' ? data : null;
		} catch (err) {
			return null;
		}
	}

	function currentWindowInfo() {
		const [x, y] = mainWindow.getPosition();
		const [width, height] = mainWindow.getSize();
		return { x, y, width, height };
	}

	function savedWindowOnScreen(bounds) {
		const px = bounds.x + bounds.width - 8;
		const py = bounds.y + 8;
		return screen.getAllDisplays().some((display) => {
			const area = display.bounds;
			return px >= area.x && px < area.x + area.width && py >= area.y && py < area.y + area.height;
		});
	}

	function readSavedWindow() {
		const data = readNoteData();
		const bounds = data && data.window;
		if (!bounds) {
			return null;
		}
		const x = Number(bounds.x);
		const y = Number(bounds.y);
		const width = Number(bounds.width);
		const height = Number(bounds.height);
		if (![x, y, width, height].every(Number.isFinite) || width < 120 || height < 120) {
			return null;
		}
		const next = { x, y, width, height };
		return savedWindowOnScreen(next) ? next : null;
	}

	function topRightBounds() {
		const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
		const [width, height] = mainWindow.getSize();
		return {
			x: Math.round(area.x + area.width - width),
			y: Math.round(area.y),
			width,
			height
		};
	}

	function placeInitialWindow() {
		const saved = readSavedWindow();
		const bounds = saved || topRightBounds();
		applyingBounds = true;
		mainWindow.setBounds(bounds);
		setTimeout(() => {
			applyingBounds = false;
		}, 200);
		saveWindowInfoSync();
		console.log("[index.js] initial window x:" + bounds.x + " y:" + bounds.y + " w:" + bounds.width + " h:" + bounds.height + (saved ? " restored" : " top-right"));
	}

	function saveWindowInfoSync() {
		if (!mainWindow || mainWindow.isDestroyed()) {
			return;
		}
		const data = readNoteData() || defaultNoteData();
		data.window = currentWindowInfo();
		try {
			fs.writeFileSync(dataFilePath(), JSON.stringify(data));
		} catch (err) {
			console.log('[index.js] save window error:', err);
		}
	}

	function scheduleWindowSave() {
		if (applyingBounds || !mainWindow || mainWindow.isDestroyed()) {
			return;
		}
		clearTimeout(windowSaveTimer);
		windowSaveTimer = setTimeout(saveWindowInfoSync, 80);
	}

	function storeWindowPosition() {
		if (windowSaveTimer) {
			clearTimeout(windowSaveTimer);
			windowSaveTimer = null;
		}
		saveWindowInfoSync();
		app.quit();
	}

});
